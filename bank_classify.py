import re, json, unicodedata

raw = open('/tmp/src_qb_three_sources-c0d04c46.txt', encoding='utf-8', errors='ignore').read()
BIDI = ''.join(chr(c) for c in [0x200b,0x200c,0x200d,0x200e,0x200f,0x061c,0x202a,0x202b,0x202c,0x202d,0x202e,0x2066,0x2067,0x2068,0x2069])
for ch in BIDI:
    raw = raw.replace(ch, '')
pages = raw.split('\f')


def norm(s):
    s = unicodedata.normalize('NFKC', s)
    s = re.sub(r'[\u064b-\u0652\u0640]', '', s)
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
    s = re.sub(r'[^\u0621-\u064A0-9]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


QRE = re.compile(r'\.\s?(\d{1,4})\s*(?=[\u0621-\u064A])')
OPT = re.compile(r'[أبجد]\s?\)')
IMG = re.compile(r'صورة|أمامك|الشكل|خريطة|الجدول|المخطط|بالرسم')

mcq, essay = [], []
for pi, pg in enumerate(pages, 1):
    ms = list(QRE.finditer(pg))
    for k, m in enumerate(ms):
        start = m.end()
        end = ms[k + 1].start() if k + 1 < len(ms) else len(pg)
        chunk = pg[start:end]
        b = chunk.find('[')
        stem = chunk[:b] if b > 0 else chunk[:220]
        stem = re.sub(r'\s+', ' ', stem).strip()
        if len(stem) < 15:
            continue
        rec = {'pdf_page': pi, 'n': int(m.group(1)), 'stem': stem}
        if len(OPT.findall(chunk)) >= 4:
            mcq.append(rec)
        else:
            essay.append(rec)

print('MCQ:', len(mcq), ' essay/non-mcq:', len(essay))


def uniqcount(rows):
    d = {}
    for r in rows:
        k = norm(r['stem'])
        d[k] = d.get(k, 0) + 1
    return len(d), sum(v - 1 for v in d.values() if v > 1)


u1, r1 = uniqcount(mcq)
u2, r2 = uniqcount(essay)
print('MCQ unique:', u1, 'repeats inside file:', r1)
print('essay unique:', u2, 'repeats inside file:', r2)
print('MCQ needing image:', sum(1 for r in mcq if IMG.search(r['stem'])))

src = open('data.js', encoding='utf-8').read()
D = json.loads(src[src.find('{'):src.rfind('}') + 1])
plat = []
for i, l in enumerate(D['g1']['lessons']):
    for q in l['mcq']:
        plat.append(('g1|lesson|%d|%s' % (i, q['n']), q['text']))
for i, e in enumerate(D['g1']['exams']):
    for q in e['mcq']:
        plat.append(('g1|exam|%d|%s' % (i, q['n']), q['text']))
for ui, u in enumerate(D['g2']['units']):
    for li, l in enumerate(u['lessons']):
        for q in (l.get('mcq') or []):
            plat.append(('g2|lesson|%d_%d|%s' % (ui, li, q['n']), q['text']))
for i, e in enumerate(D['g2']['exams']):
    for q in e['mcq']:
        plat.append(('g2|exam|%d|%s' % (i, q['n']), q['text']))
print('platform MCQ:', len(plat))


def grams(s, n=4):
    s = norm(s).replace(' ', '')
    return set(s[i:i + n] for i in range(len(s) - n + 1))


pg = [(k, grams(t)) for k, t in plat]
inv = {}
for idx, (k, g) in enumerate(pg):
    for gr in g:
        inv.setdefault(gr, set()).add(idx)

hits = 0
hitlist = []
for r in mcq:
    g = grams(r['stem'])
    cand = {}
    for gr in g:
        for idx in inv.get(gr, ()):
            cand[idx] = cand.get(idx, 0) + 1
    if not cand:
        continue
    idx = max(cand.items(), key=lambda x: x[1])[0]
    inter = len(g & pg[idx][1])
    jac = inter / len(g | pg[idx][1])
    if jac >= 0.55:
        hits += 1
        hitlist.append({'bank_page': r['pdf_page'], 'bank_n': r['n'], 'platform': pg[idx][0], 'sim': round(jac, 2)})

print('MCQ likely already on platform (jaccard>=0.55):', hits)
json.dump({'mcq': mcq, 'essay': essay, 'dups_on_platform': hitlist}, open('bank_final.json', 'w'), ensure_ascii=False)
print('sample:', hitlist[:3])
