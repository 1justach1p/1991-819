"""用 edge-tts（微软“云扬”）逐句生成旁白，做广播式的后期处理，读取逐词时间戳，排出整片时间轴。

python scripts/tts.py            # 只生成缺失或改过的句子；后期处理每次都重做（很快）
python scripts/tts.py --force    # 全部重新生成

narration.json 里某一句读得别扭时，可以给它加 "parts"：分成几段各自按完整的句子合成，再拼回一条录音（"partGap" 是段间停顿，默认 0.3 秒）。

输出：
  scripts/tts_raw/lNN.mp3   edge-tts 原始录音（24kHz，96kbps）
  public/tts/lNN.mp3        后期处理后的旁白（48kHz）
  src/data/timeline.json    场景/句子/字幕分段/高亮词的时间（秒），供 Remotion 使用
"""
import asyncio, json, os, re, subprocess, sys, hashlib

import aiohttp
import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, 'narration.json')
RAW = os.path.join(HERE, 'tts_raw')
OUT_AUDIO = os.path.join(ROOT, 'public', 'tts')
OUT_JSON = os.path.join(ROOT, 'src', 'data', 'timeline.json')
CACHE = os.path.join(RAW, 'cache.json')

PUNCT = '，。：；、！？—'
MAX_CHUNK = 20  # 每条字幕最多字数

# edge-tts 固定请求 24kHz/48kbps 的 MP3。在线朗读服务还接受 24kHz/96kbps（实测 48kHz、PCM、Opus 等都会被拒），
# 这里在发出配置时把格式换掉：采样率不变，但压缩失真少一半。
DEFAULT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3'
_send_str = aiohttp.ClientWebSocketResponse.send_str
_format = {'v': DEFAULT_FORMAT}


async def _send_str_fmt(self, data, *a, **k):
    if _format['v'] != DEFAULT_FORMAT and DEFAULT_FORMAT in data:
        data = data.replace(DEFAULT_FORMAT, _format['v'])
    return await _send_str(self, data, *a, **k)


aiohttp.ClientWebSocketResponse.send_str = _send_str_fmt

# 广播式人声处理（不改变时长，逐词时间戳照常可用）：
# 升到 48kHz → 去掉 70Hz 以下的低频 → 250Hz 减 2dB 去浑 → 3.2kHz 加 2.5dB 提清晰度 → 7kHz 以上加 2dB
# → 激励器在 6.5kHz 以上补出原录音缺的 12kHz 以上泛音 → 轻压缩让音量稳定 → 限幅 -1dBFS；最后整句统一到 -20 LUFS
POST = ('aresample=48000:resampler=soxr,highpass=f=70,equalizer=f=250:t=q:w=1.2:g=-2,equalizer=f=3200:t=q:w=1.0:g=2.5,'
        'highshelf=f=7000:g=2,aexciter=amount=1:drive=6:freq=6500:ceil=16000:blend=0,'
        'acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=1.5,alimiter=limit=0.89:level=false')
TARGET_LUFS = -20.0

# edge-tts 的逐词时间戳（WordBoundary）比录音里实际开口早：逐句用停顿检测实测 0.08–0.20 秒、中位 0.12 秒，整句恒定不漂移；
# 后期处理里的限幅器再带来约 0.01 秒延迟。排时间轴时统一往后推，字幕、高亮和画面切换才对得上声音。
WORD_LAG = 0.13


def probe_duration(path):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path])
    return float(out.decode().strip())


def loudness(path):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', err)[-1])


def post_process(raw, out):
    tmp = out + '.wav'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', POST, '-c:a', 'pcm_s16le', tmp], check=True)
    gain = TARGET_LUFS - loudness(tmp)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.89:level=false',
                    '-c:a', 'libmp3lame', '-b:a', '256k', '-ar', '48000', out], check=True)
    os.remove(tmp)


async def synth(text, voice, rate, pitch, fmt, path):
    _format['v'] = fmt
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


async def synth_parts(parts, voice, rate, pitch, fmt, path, gap):
    """一句话拆成几段分别合成（每段都按完整的句子念，语调更自然），再拼回一条录音。
    每段从第一个词开口前一点切到最后一个词念完之后，段与段之间留 gap 秒；逐词时间戳按拼接位置平移。"""
    words, segs, offset = [], [], 0.0
    for i, part in enumerate(parts):
        tmp = '%s.p%d.mp3' % (path, i)
        w = await synth(part, voice, rate, pitch, fmt, tmp)
        # 时间戳比实际开口早约 WORD_LAG 秒：开头留到开口前 0.08 秒，结尾留到收音后约 0.15 秒
        lead = 0.0 if i == 0 else max(0.0, w[0]['start'] + WORD_LAG - 0.08)
        end = w[-1]['end'] + WORD_LAG + 0.15 if i < len(parts) - 1 else probe_duration(tmp)
        words += [dict(x, start=x['start'] - lead + offset, end=x['end'] - lead + offset) for x in w]
        segs.append((tmp, lead, end))
        offset += end - lead + gap
    inputs, graph = [], []
    for i, (tmp, lead, end) in enumerate(segs):
        inputs += ['-i', tmp]
        pad = '' if i == len(segs) - 1 else ',apad=pad_dur=%.3f' % gap
        graph.append('[%d]atrim=start=%.3f:end=%.3f,asetpts=PTS-STARTPTS%s[a%d]' % (i, lead, end, pad, i))
    graph.append(''.join('[a%d]' % i for i in range(len(segs))) + 'concat=n=%d:v=0:a=1' % len(segs))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *inputs, '-filter_complex', ';'.join(graph), '-c:a', 'pcm_s16le', path], check=True)
    for tmp, _, _ in segs:
        os.remove(tmp)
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
    os.makedirs(RAW, exist_ok=True)
    os.makedirs(OUT_AUDIO, exist_ok=True)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) and not force else {}
    voice, rate, pitch = cfg['voice'], cfg['rate'], cfg['pitch']
    fmt = cfg.get('format', DEFAULT_FORMAT)

    t = cfg['leadIn']
    scenes, lines, n = [], [], 0
    for si, sc in enumerate(cfg['scenes']):
        sc_lines = []
        for li, ln in enumerate(sc['lines']):
            n += 1
            lid = 'l%02d' % n
            parts = ln.get('parts')  # 可选：分段合成再拼接，拼起来的字要和 text 一致（标点可以不同）
            if parts:
                strip = lambda x: re.sub(r'[，。：；、！？—“”《》\s]', '', x)
                assert strip(''.join(parts)) == strip(ln['text']), (lid, parts)
            raw = os.path.join(RAW, lid + ('.wav' if parts else '.mp3'))
            path = os.path.join(OUT_AUDIO, lid + '.mp3')
            gap_parts = ln.get('partGap', 0.3)
            key = hashlib.sha1(json.dumps([ln['text'], voice, rate, pitch, fmt] + ([parts, gap_parts] if parts else [])).encode()).hexdigest()
            if cache.get(lid, {}).get('key') == key and os.path.exists(raw):
                words = cache[lid]['words']
            else:
                print('TTS', lid, ' | '.join(parts) if parts else ln['text'])
                if parts:
                    words = asyncio.run(synth_parts(parts, voice, rate, pitch, fmt, raw, gap_parts))
                else:
                    words = asyncio.run(synth(ln['text'], voice, rate, pitch, fmt, raw))
                cache[lid] = {'key': key, 'words': words}
            post_process(raw, path)
            dur = probe_duration(path)
            words = [dict(w, start=w['start'] + WORD_LAG, end=w['end'] + WORD_LAG) for w in words]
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
