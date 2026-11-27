"""用本地的 Fun-CosyVoice3-0.5B 生成旁白，并用 Whisper 做逐字对齐。

需要用 CosyVoice 的虚拟环境运行（见 README），例如：
  I:/819_game_tts/CosyVoice/.venv/Scripts/python.exe scripts/tts_cosy.py \
      --cosy I:/819_game_tts/CosyVoice --model I:/819_game_tts/models/Fun-CosyVoice3-0.5B \
      --ref scripts/voice/ref.wav --ref-text scripts/voice/ref.txt

输出与 scripts/tts.py（edge-tts 版）相同：public/tts/lNN.mp3 + public/tts/cache.json（逐字时间戳）。
之后照常运行 python scripts/tts.py 排时间轴（缓存命中，不会再调用 edge-tts）。

- 语气：CosyVoice3 的 instruct2 模式，指令见 narration.json 的 "instruct"；音色取自参考录音（只用来提取说话人特征）。
- 质检：Whisper 识别每句的结果与原文逐字比对，字错误率（CER）超过 0.08 就换随机种子重做，最多 3 次。
"""
import argparse, difflib, hashlib, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PUNCT_RE = re.compile(r'[，。：；、！？—“”《》（）\s,.:;!?"\'()]')


def key_of(text, cfg):
    return hashlib.sha1(json.dumps([text, cfg['voice'], cfg['rate'], cfg['pitch']]).encode()).hexdigest()


def align(text, segs):
    """把 Whisper 的逐词结果对齐到原文的每个字，返回 [{text, start, end}] 与 CER。"""
    hyp_chars, hyp_t = [], []
    for w in segs:
        word = PUNCT_RE.sub('', w['word'])
        if not word:
            continue
        n = len(word)
        for i, c in enumerate(word):
            s = w['start'] + (w['end'] - w['start']) * i / n
            hyp_chars.append(c)
            hyp_t.append((s, w['start'] + (w['end'] - w['start']) * (i + 1) / n))
    ref_idx = [i for i, c in enumerate(text) if not PUNCT_RE.match(c)]
    ref_chars = [text[i] for i in ref_idx]
    sm = difflib.SequenceMatcher(a=ref_chars, b=hyp_chars, autojunk=False)
    times = [None] * len(ref_chars)
    matched = 0
    for a, b, n in sm.get_matching_blocks():
        for k in range(n):
            times[a + k] = hyp_t[b + k]
        matched += n
    cer = 1 - matched / max(1, len(ref_chars))
    # 没对上的字按前后插值
    known = [i for i, t in enumerate(times) if t]
    for i in range(len(times)):
        if times[i]:
            continue
        prev = max([k for k in known if k < i], default=None)
        nxt = min([k for k in known if k > i], default=None)
        if prev is not None and nxt is not None:
            s = times[prev][1] + (times[nxt][0] - times[prev][1]) * (i - prev) / (nxt - prev)
        elif prev is not None:
            s = times[prev][1]
        elif nxt is not None:
            s = max(0.0, times[nxt][0] - 0.2 * (nxt - i))
        else:
            s = 0.0
        times[i] = (s, s + 0.15)
    words = [{'text': ref_chars[i], 'start': round(times[i][0], 3), 'end': round(times[i][1], 3)} for i in range(len(ref_chars))]
    return words, cer


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cosy', required=True)
    ap.add_argument('--model', required=True)
    ap.add_argument('--ref', required=True)
    ap.add_argument('--ref-text', required=True)
    ap.add_argument('--whisper', default='medium')
    ap.add_argument('--only', default='', help='只生成这些句子，例如 l01,l05')
    ap.add_argument('--force', action='store_true')
    args = ap.parse_args()

    sys.path.insert(0, args.cosy)
    sys.path.insert(0, os.path.join(args.cosy, 'third_party', 'Matcha-TTS'))
    import torch, torchaudio, whisper
    from cosyvoice.cli.cosyvoice import AutoModel

    cfg = json.load(open(os.path.join(HERE, 'narration.json'), encoding='utf-8'))
    instruct = 'You are a helpful assistant. ' + cfg.get('instruct', '') + '<|endofprompt|>'
    out_dir = os.path.join(ROOT, 'public', 'tts')
    os.makedirs(out_dir, exist_ok=True)
    cache_path = os.path.join(out_dir, 'cache.json')
    cache = json.load(open(cache_path, encoding='utf-8')) if os.path.exists(cache_path) else {}

    lines = [ln for sc in cfg['scenes'] for ln in sc['lines']]
    todo = []
    for n, ln in enumerate(lines, 1):
        lid = 'l%02d' % n
        if args.only and lid not in args.only.split(','):
            continue
        if not args.force and cache.get(lid, {}).get('key') == key_of(ln['text'], cfg) and os.path.exists(os.path.join(out_dir, lid + '.mp3')):
            continue
        todo.append((lid, ln['text']))
    print('to synthesize:', [t[0] for t in todo])
    if not todo:
        return

    tts = AutoModel(model_dir=args.model)
    asr = whisper.load_model(args.whisper, device='cuda' if torch.cuda.is_available() else 'cpu')
    sr = tts.sample_rate
    for lid, text in todo:
        best = None
        for attempt in range(3):
            torch.manual_seed(1991 + attempt * 101 + int(lid[1:]))
            chunks = [j['tts_speech'] for j in tts.inference_instruct2(text, instruct, args.ref, stream=False)]
            wav = torch.cat(chunks, dim=1)
            tmp = os.path.join(out_dir, lid + '.wav')
            torchaudio.save(tmp, wav, sr)
            res = asr.transcribe(tmp, language='zh', word_timestamps=True, initial_prompt='以下是普通话纪录片旁白，使用简体中文。')
            segs = [w for s in res['segments'] for w in s.get('words', [])]
            words, cer = align(text, segs)
            print(f'{lid} try{attempt} cer={cer:.3f} dur={wav.shape[1] / sr:.2f}s asr={res["text"][:40]}')
            if best is None or cer < best[0]:
                best = (cer, words, wav)
            if cer <= 0.08:
                break
        cer, words, wav = best
        tmp = os.path.join(out_dir, lid + '.wav')
        torchaudio.save(tmp, wav, sr)
        # 统一响度，转成 mp3
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', 'loudnorm=I=-20:TP=-2:LRA=11', '-ar', '24000', '-c:a', 'libmp3lame', '-q:a', '2',
                        os.path.join(out_dir, lid + '.mp3')], check=True)
        os.remove(tmp)
        cache[lid] = {'key': key_of(text, cfg), 'words': words, 'cer': round(cer, 3), 'engine': cfg['voice']}
        json.dump(cache, open(cache_path, 'w', encoding='utf-8'), ensure_ascii=False)
    print('done')


if __name__ == '__main__':
    main()
