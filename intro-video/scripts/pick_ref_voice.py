"""从 Mozilla Common Voice 22 中文（zh-CN，CC0）开发集里挑一位成年男声，拼成 CosyVoice 的参考录音。

用 CosyVoice 的虚拟环境运行（需要 librosa）：
  python scripts/pick_ref_voice.py <dev.tsv> <clip_durations.tsv> <zh-CN_dev_0.tar>
数据来自 Hugging Face 上的 CC0 转载 fsicoli/common_voice_22_0（Mozilla Common Voice Corpus 22 的非官方版本）。

挑选：男声、30–60 岁、投票全部通过、单条 ≥ 4.5 秒、至少 6 条；
逐条测底噪（最安静 50ms 窗的 RMS）与基频中位数，取底噪低、基频低（声音沉）的一位，
把他最干净的几条拼成约 15 秒（CosyVoice 参考音建议 < 30 秒）。
"""
import collections, csv, io, json, os, subprocess, sys, tarfile
import numpy as np
import librosa
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'voice')
dev_tsv, dur_tsv, tar_path = sys.argv[1:4]

dur = {}
with open(dur_tsv, encoding='utf-8') as f:
    next(f)
    for line in f:
        c, d = line.rstrip('\n').split('\t')
        dur[c] = int(d)
rows = list(csv.DictReader(open(dev_tsv, encoding='utf-8'), delimiter='\t'))
by = collections.defaultdict(list)
for r in rows:
    if r['gender'].startswith('male') and r['age'] in ('thirties', 'fourties', 'fifties', 'sixties') \
            and int(r['up_votes']) >= 2 and int(r['down_votes']) == 0 and dur.get(r['path'], 0) >= 4500:
        by[r['client_id']].append(r)
cands = {cid: clips for cid, clips in by.items() if len(clips) >= 6}
want = {r['path']: (cid, r) for cid, clips in cands.items() for r in clips}
print('candidate speakers', len(cands), 'clips', len(want))


def decode(data):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'], input=data, capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)


stats = collections.defaultdict(list)
audio = {}
with tarfile.open(tar_path) as tf:
    for m in tf:
        name = os.path.basename(m.name)
        if name not in want:
            continue
        y = decode(tf.extractfile(m).read())
        y, _ = librosa.effects.trim(y, top_db=35)
        if len(y) < 16000 * 3:
            continue
        win = 800
        rms = np.sqrt(np.convolve(y ** 2, np.ones(win) / win, mode='valid'))[::win]
        noise_db = 20 * np.log10(np.percentile(rms, 5) + 1e-9)
        speech_db = 20 * np.log10(np.percentile(rms, 90) + 1e-9)
        f0, vflag, _ = librosa.pyin(y, fmin=60, fmax=300, sr=16000, frame_length=1024)
        f0m = float(np.nanmedian(f0[vflag])) if np.any(vflag) else 999
        cid, r = want[name]
        stats[cid].append({'path': name, 'snr': speech_db - noise_db, 'noise': noise_db, 'f0': f0m, 'sentence': r['sentence'], 'dur': len(y) / 16000, 'age': r['age'], 'accents': r['accents']})
        audio[name] = y

ranked = []
for cid, st in stats.items():
    if len(st) < 4:
        continue
    snr = np.median([s['snr'] for s in st])
    f0 = np.median([s['f0'] for s in st])
    ranked.append((snr - 0.15 * max(0, f0 - 100), cid, snr, f0, st))
ranked.sort(reverse=True)
for score, cid, snr, f0, st in ranked[:8]:
    print(f'{cid[:10]} score={score:.1f} snr={snr:.1f}dB f0={f0:.0f}Hz clips={len(st)} {st[0]["age"]} {st[0]["accents"][:20]}')

_, cid, snr, f0, st = ranked[0]
st.sort(key=lambda s: -s['snr'])
picked, total = [], 0.0
for s in st:
    if total >= 13:
        break
    picked.append(s)
    total += s['dur']
gap = np.zeros(int(16000 * 0.3), dtype=np.float32)
y = np.concatenate([np.concatenate([audio[s['path']], gap]) for s in picked])[: int(16000 * 25)]
y = y / (np.max(np.abs(y)) + 1e-9) * 0.9
os.makedirs(OUT, exist_ok=True)
sf.write(os.path.join(OUT, 'ref.wav'), y, 16000)
text = '，'.join(s['sentence'].rstrip('。') for s in picked) + '。'
open(os.path.join(OUT, 'ref.txt'), 'w', encoding='utf-8').write(text)
json.dump({'source': 'Mozilla Common Voice Corpus 22, zh-CN dev split (CC0 1.0), via huggingface.co/datasets/fsicoli/common_voice_22_0',
           'client_id': cid, 'clips': [s['path'] for s in picked], 'sentences': [s['sentence'] for s in picked],
           'median_snr_db': round(float(snr), 1), 'median_f0_hz': round(float(f0), 1), 'seconds': round(len(y) / 16000, 2)},
          open(os.path.join(OUT, 'ref.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('picked', cid[:10], [s['path'] for s in picked], 'seconds', round(len(y) / 16000, 2))
print('ref text:', text)
