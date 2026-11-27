"""读取每句旁白的逐词时间戳，排出整片时间轴；引擎为 edge 时顺带用 edge-tts 生成旁白。

python scripts/tts.py            # 只生成缺失的句子（cosyvoice3 引擎时只排时间轴，录音由 scripts/tts_cosy.py 生成）
python scripts/tts.py --force    # edge 引擎：全部重新生成（cosyvoice3 引擎时不要加，会清掉缓存）

输出：
  public/tts/lNN.mp3        每句旁白
  src/data/timeline.json    场景/句子/字幕分段/高亮词的时间（秒），供 Remotion 使用
"""
import asyncio, json, os, re, subprocess, sys, hashlib

import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, 'narration.json')
OUT_AUDIO = os.path.join(ROOT, 'public', 'tts')
OUT_JSON = os.path.join(ROOT, 'src', 'data', 'timeline.json')
CACHE = os.path.join(OUT_AUDIO, 'cache.json')

PUNCT = '，。：；、！？—'
MAX_CHUNK = 20  # 每条字幕最多字数


def probe_duration(path):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path])
    return float(out.decode().strip())


async def synth(text, voice, rate, pitch, path):
    com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary='WordBoundary')
    words, audio = [], bytearray()
    async for ch in com.stream():
        if ch['type'] == 'audio':
            audio.extend(ch['data'])
        elif ch['type'] == 'WordBoundary':
            words.append({'text': ch['text'], 'start': ch['offset'] / 1e7, 'end': (ch['offset'] + ch['duration']) / 1e7})
    with open(path, 'wb') as f:
        f.write(audio)
    return words


def map_words(text, words):
    """给每个词找到它在原句里的字符位置。"""
    cur = 0
    for w in words:
        i = text.find(w['text'], cur)
        if i < 0:  # TTS 可能把数字读成汉字，退而按顺序推进
            w['char'] = cur
        else:
            w['char'] = i
            cur = i + len(w['text'])
    return words


def time_at_char(words, idx, fallback):
    for w in words:
        if w['char'] >= idx:
            return w['start']
    return fallback


def split_chunks(text):
    """先按标点切成短语，再把短语拼成不超过 MAX_CHUNK 字的字幕条。"""
    parts, buf = [], ''
    for i, c in enumerate(text):
        if c in '”》' and not buf and parts:  # 句末的后引号跟着前一段
            parts[-1] = (parts[-1][0], parts[-1][1] + c)
            continue
        buf += c
        if c in PUNCT:
            parts.append((i + 1 - len(buf), buf))
            buf = ''
    if buf:
        parts.append((len(text) - len(buf), buf))
    chunks = []
    for start, p in parts:
        if chunks and len(chunks[-1][1]) + len(p) <= MAX_CHUNK and not chunks[-1][1].endswith(('。', '：')):
            chunks[-1] = (chunks[-1][0], chunks[-1][1] + p)
        else:
            chunks.append((start, p))
    return chunks


def clean(s):
    s = s.strip()
    s = re.sub('[，。；、：]$', '', s)
    s = re.sub('。”$', '”', s)
    return s.replace('——', ' —— ')


def main():
    force = '--force' in sys.argv
    cfg = json.load(open(SRC, encoding='utf-8'))
    os.makedirs(OUT_AUDIO, exist_ok=True)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) and not force else {}
    voice, rate, pitch = cfg['voice'], cfg['rate'], cfg['pitch']

    t = cfg['leadIn']
    scenes, lines, n = [], [], 0
    for si, sc in enumerate(cfg['scenes']):
        sc_lines = []
        for li, ln in enumerate(sc['lines']):
            n += 1
            lid = 'l%02d' % n
            path = os.path.join(OUT_AUDIO, lid + '.mp3')
            key = hashlib.sha1(json.dumps([ln['text'], voice, rate, pitch]).encode()).hexdigest()
            if cache.get(lid, {}).get('key') == key and os.path.exists(path):
                words = cache[lid]['words']
            elif cfg.get('engine', 'edge') != 'edge':
                raise SystemExit(f'{lid} 还没有用 {cfg["engine"]} 生成（或解说词改过了）：先运行 scripts/tts_cosy.py，再运行本脚本')
            else:
                print('TTS', lid, ln['text'])
                words = asyncio.run(synth(ln['text'], voice, rate, pitch, path))
                cache[lid] = {'key': key, 'words': words}
            dur = probe_duration(path)
            map_words(ln['text'], words)
            chunks = []
            for ci, (cstart, ctext) in enumerate(split_chunks(ln['text'])):
                chunks.append({'text': clean(ctext), 'from': 0 if ci == 0 else time_at_char(words, cstart, dur)})
            for ci, c in enumerate(chunks):
                c['to'] = chunks[ci + 1]['from'] if ci + 1 < len(chunks) else dur
            hls = []
            for h in ln.get('hl', []):
                i = ln['text'].find(h)
                if i >= 0:
                    hls.append({'text': h, 'at': time_at_char(words, i, 0)})
            last = li == len(sc['lines']) - 1
            gap = ln.get('pauseAfter', cfg['gapScene'] if last else cfg['gapLine'])
            item = {'id': lid, 'scene': sc['id'], 'text': ln['text'], 'start': round(t, 3), 'dur': round(dur, 3),
                    'chunks': chunks, 'hl': hls, 'words': [{'t': w['text'], 's': w['start']} for w in words]}
            lines.append(item)
            sc_lines.append(item)
            t += dur + gap
        scenes.append({'id': sc['id'], 'firstStart': sc_lines[0]['start'], 'lastEnd': sc_lines[-1]['start'] + sc_lines[-1]['dur']})

    total = lines[-1]['start'] + lines[-1]['dur'] + cfg['tail']
    # 场景切换点：落在两段旁白之间停顿的正中
    for i, s in enumerate(scenes):
        s['from'] = 0 if i == 0 else round((scenes[i - 1]['lastEnd'] + s['firstStart']) / 2, 3)
    for i, s in enumerate(scenes):
        s['to'] = scenes[i + 1]['from'] if i + 1 < len(scenes) else round(total, 3)

    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
    out = {'fps': cfg['fps'], 'total': round(total, 3), 'scenes': scenes, 'lines': lines}
    json.dump(out, open(OUT_JSON, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    chars = sum(len(re.sub(r'[，。：；、！？—“”《》\s]', '', l['text'])) for l in lines)
    print('lines', len(lines), 'chars', chars, 'total %.1fs' % total)
    for s in scenes:
        print('  %-11s %6.2f → %6.2f' % (s['id'], s['from'], s['to']))


if __name__ == '__main__':
    main()
