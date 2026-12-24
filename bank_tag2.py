import re, json, unicodedata

BIDI = ''.join(chr(c) for c in [0x200b,0x200c,0x200d,0x200e,0x200f,0x061c,0x202a,0x202b,0x202c,0x202d,0x202e,0x2066,0x2067,0x2068,0x2069])

def norm(s):
    for ch in BIDI:
        s = s.replace(ch, '')
    s = unicodedata.normalize('NFKC', s)
    s = re.sub(r'[\u064b-\u0652\u0640]', '', s)
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
    s = re.sub(r'[^\u0621-\u064A0-9]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def grams(s, n=3):
    s = norm(s).replace(' ', '')
    return set(s[i:i + n] for i in range(len(s) - n + 1))

rows = json.load(open('bank_tagged.json'))

texts = []
for path in ['/tmp/src_docx_ministry.txt', '/tmp/src_EgyptianHistory-Ar-EB-part1.txt']:
    t = open(path, encoding='utf-8', errors='ignore').read()
    for ch in BIDI:
        t = t.replace(ch, '')
    texts.append(re.sub(r'\s+', ' ', t))
book = ' '.join(texts)
print('book chars:', len(book))

W, STEP = 160, 80
wins = [book[i:i + W] for i in range(0, len(book) - W, STEP)]
print('windows:', len(wins))
inv = {}
wg = []
for i, w in enumerate(wins):
    g = grams(w)
    wg.append(g)
    for gr in g:
        inv.setdefault(gr, set()).add(i)

def best(stem):
    g = grams(stem)
    if not g:
        return 0.0, -1
    cand = {}
    for gr in g:
        for idx in inv.get(gr, ()):
            cand[idx] = cand.get(idx, 0) + 1
    if not cand:
        return 0.0, -1
    top = sorted(cand.items(), key=lambda x: -x[1])[:8]
    bs, bi = 0.0, -1
    for idx, _ in top:
        inter = len(g & wg[idx])
        j = inter / len(g | wg[idx])
        if j > bs:
            bs, bi = j, idx
    return bs, bi

out = []
for r in rows:
    s, bi = best(r['stem'])
    r['book_score'] = round(s, 2)
    r['book_window'] = wins[bi][:200] if bi >= 0 else ''
    if r['on_platform']:
        r['status'] = 'مكرر على المنصة'
    elif r['needs_image']:
        r['status'] = 'محتاج صورة'
    elif s >= 0.34:
        r['status'] = 'مرشح لسند في كتاب الوزارة'
    else:
        r['status'] = 'مالوش سند مرشح — مراجعة يدوية'
    out.append(r)

json.dump(out, open('bank_tagged.json', 'w'), ensure_ascii=False)
from collections import Counter
c = Counter(x['status'] for x in out)
for k, v in c.most_common():
    print(k, v)
print('total', len(out))
