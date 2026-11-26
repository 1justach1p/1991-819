# MusicXML (.mxl inside the IMSLP zip) -> list of sounding notes per part: (beat, dur, midi, tremolo)
import sys, zipfile, io, json, xml.etree.ElementTree as ET
src, flow, m0, m1 = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
outer = zipfile.ZipFile(src)
name = [n for n in outer.namelist() if ('Flow %s.mxl' % flow) in n][0]
inner = zipfile.ZipFile(io.BytesIO(outer.read(name)))
xn = [n for n in inner.namelist() if n.endswith('.xml') and not n.startswith('META-INF')][0]
root = ET.fromstring(inner.read(xn))
STEP = {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
res = {}
for p in root.findall('part'):
    pid = p.get('id'); div = 1; trans = 0; t = 0.0
    notes = []; open_ties = {}
    last_start = 0.0
    for m in p.findall('measure'):
        mn = int(''.join(ch for ch in m.get('number') if ch.isdigit()))
        mstart = (mn - 1) * 4.0
        pos = 0.0
        for el in m:
            if el.tag == 'attributes':
                if el.find('divisions') is not None: div = int(el.find('divisions').text)
                tr = el.find('transpose')
                if tr is not None: trans = int(tr.findtext('chromatic') or 0) + 12 * int(tr.findtext('octave-change') or 0)
            elif el.tag == 'backup': pos -= int(el.find('duration').text) / div
            elif el.tag == 'forward': pos += int(el.find('duration').text) / div
            elif el.tag == 'note':
                if el.find('grace') is not None: continue
                dur = int(el.find('duration').text) / div
                chord = el.find('chord') is not None
                start = last_start if chord else pos
                if not chord: pos += dur
                last_start = start
                if el.find('rest') is not None or not (m0 <= mn <= m1): continue
                pt = el.find('pitch')
                midi = 12 * (int(pt.findtext('octave')) + 1) + STEP[pt.findtext('step')] + int(float(pt.findtext('alter') or 0)) + trans
                types = [x.get('type') for x in el.findall('tie')]
                trem = 1 if el.find('.//tremolo') is not None else 0
                ab = mstart + start
                key = (midi, el.findtext('voice') or '1', el.findtext('staff') or '1')
                if 'stop' in types and key in open_ties:
                    n = open_ties[key]; n[1] += dur
                    if 'start' not in types: del open_ties[key]
                    continue
                n = [round(ab - (m0 - 1) * 4, 4), dur, midi, trem]
                notes.append(n)
                if 'start' in types: open_ties[key] = n
    if notes: res[pid] = sorted(notes)
json.dump(res, sys.stdout)
