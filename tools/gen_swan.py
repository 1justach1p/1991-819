# Build the title-music data block for js/audio.js from the MusicXML events of Swan Lake Suite No.1 Scène, bars 1–26
import json, sys
d = json.load(open(sys.argv[1]))
def fmt(x):
    s = ('%.3f' % x).rstrip('0').rstrip('.')
    return s[1:] if s.startswith('0.') else s
def arr(notes):
    return '[' + ','.join('%s,%s,%d' % (fmt(b), fmt(du), n) for b, du, n in notes) + ']'
bar = lambda b: int(b // 4) + 1
V = {}
V['ob'] = [(b, du, n) for b, du, n, t in d['P3'] if b < 73]                 # Oboe I — 主旋律（第2–19小节）
V['hn'] = [(b, du, n) for b, du, n, t in d['P9'] if b >= 72]                # Horn I（实音）— 第19–26小节的主题
V['fl'] = [(b, du, n) for b, du, n, t in d['P1'] if b >= 72]                # Flute I
V['st'] = sorted([(b, du, n) for p in ('P21', 'P22', 'P23') for b, du, n, t in d[p]])   # 弦乐震音
V['hp'] = [(b, du, n) for b, du, n, t in d['P20']]                          # 竖琴
arco = lambda b: bar(b) in (7, 8) or 19 <= bar(b) <= 25
V['vc'] = [(b, du, n) for b, du, n, t in d['P24'] if arco(b)]               # 大提琴（拉奏，震音）
V['pz'] = [(b, du, n) for b, du, n, t in d['P24'] if not arco(b)]           # 大提琴（拨奏）
V['cb'] = [(b, du, n) for b, du, n, t in d['P25']]                          # 低音提琴（实音，低八度）
V['tb'] = sorted([(b, du, n) for p in ('P15', 'P16', 'P17', 'P18') for b, du, n, t in d[p]])  # 长号、大号
V['tp'] = [(b, du, n) for b, du, n, t in d['P19']]                          # 定音鼓滚奏
print('  var SWAN = {')
for k, v in V.items():
    print('    %s: %s,' % (k, arr(v)))
print('  };')
sys.stderr.write(' '.join('%s=%d' % (k, len(v)) for k, v in V.items()) + '\n')
