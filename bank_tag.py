import re, json, unicodedata
from collections import Counter

BIDI = ''.join(chr(c) for c in [0x200b,0x200c,0x200d,0x200e,0x200f,0x061c,0x202a,0x202b,0x202c,0x202d,0x202e,0x2066,0x2067,0x2068,0x2069])

def norm(s):
    for ch in BIDI:
        s = s.replace(ch, '')
    s = unicodedata.normalize('NFKC', s)
    s = re.sub(r'[\u064b-\u0652\u0640]', '', s)
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
    s = re.sub(r'[^\u0621-\u064A0-9]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def grams(s, n=4):
    s = norm(s).replace(' ', '')
    return set(s[i:i + n] for i in range(len(s) - n + 1))

d = json.load(open('bank_final.json'))
mcq = d['mcq']
dup = d['dups_on_platform']
IMG = re.compile(r'صورة|أمامك|الشكل|خريطة|الجدول|المخطط|بالرسم')

img_keys = {(r['pdf_page'], r['n']) for r in mcq if IMG.search(r['stem'])}
dup_keys = {(x['bank_page'], x['bank_n']) for x in dup}
print('dup on platform:', len(dup_keys), 'image-dependent:', len(img_keys))
print('overlap (dup AND image):', len(dup_keys & img_keys))
print('dup only:', len(dup_keys - img_keys), ' image only:', len(img_keys - dup_keys))

# ---- book corpus (g2 ministry book, full text docx + EB part1 text layer)
corpus = []
for path in ['/tmp/src_docx_ministry.txt', '/tmp/src_EgyptianHistory-Ar-EB-part1.txt']:
    try:
        t = open(path, encoding='utf-8', errors='ignore').read()
    except Exception as e:
        print('missing', path, e)
        continue
    for ch in BIDI:
        t = t.replace(ch, '')
    for para in re.split(r'[\n\r]+', t):
        para = re.sub(r'\s+', ' ', para).strip()
        if len(para) < 60:
            continue
        corpus.append(para)
print('book chunks:', len(corpus))

inv = {}
chunks = []
for i, p in enumerate(corpus):
    g = grams(p)
    chunks.append(g)
    for gr in g:
        inv.setdefault(gr, set()).add(i)

def best_score(stem):
    g = grams(stem)
    if not g:
        return 0.0, -1
    cand = {}
    for gr in g:
        for idx in inv.get(gr, ()):
            cand[idx] = cand.get(idx, 0) + 1
    if not cand:
        return 0.0, -1
    top = sorted(cand.items(), key=lambda x: -x[1])[:5]
    best = 0.0
    bi = -1
    for idx, _ in top:
        inter = len(g & chunks[idx])
        j = inter / len(g | chunks[idx])
        if j > best:
            best, bi = j, idx
    return best, bi

rows = []
for r in mcq:
    s, bi = best_score(r['stem'])
    key = (r['pdf_page'], r['n'])
    rows.append({
        'pdf_page': r['pdf_page'], 'n': r['n'], 'stem': r['stem'],
        'on_platform': key in dup_keys,
        'needs_image': key in img_keys,
        'book_score': round(s, 2),
        'book_chunk': corpus[bi][:160] if bi >= 0 else ''
    })

scores = sorted(x['book_score'] for x in rows)
def pct(p):
    return scores[int(len(scores) * p)]
print('book-score percentiles: 25%%=%.2f 50%%=%.2f 75%%=%.2f 90%%=%.2f' % (pct(.25), pct(.5), pct(.75), pct(.9)))
for thr in (0.30, 0.40, 0.50):
    print('score >= %.2f : %d questions' % (thr, sum(1 for x in rows if x['book_score'] >= thr)))

json.dump(rows, open('bank_tagged.json', 'w'), ensure_ascii=False)
print('wrote bank_tagged.json rows', len(rows))
