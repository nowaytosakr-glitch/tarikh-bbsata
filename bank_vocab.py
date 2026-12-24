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

book = ''
for path in ['/tmp/src_docx_ministry.txt', '/tmp/src_EgyptianHistory-Ar-EB-part1.txt']:
    t = open(path, encoding='utf-8', errors='ignore').read()
    for ch in BIDI:
        t = t.replace(ch, '')
    book += ' ' + re.sub(r'\s+', ' ', t)
btoks = set(norm(book).split())
print('book distinct tokens:', len(btoks))

STOP = set('''من في علي على عن الي الى ان او ثم قد كان كانت هذا هذه ذلك التي الذي ما لا هو هي مع بين كل بعض غير حيث كما بعد قبل عند حتى لكي كي ايضا الا لكن و لكنه وهو وهي وهو ما هيئه شكل طريق خلال ضمن ضمنها بشان حول نحو منذ ضد دون سوي اي اي من الي به بها له لها فيه فيها عليه عليها منه منها اليه اليها'''.split())

def close(tok, pool):
    if tok in pool:
        return True
    # tolerate the pdf mangling: allow one-letter difference for len>=5
    if len(tok) < 5:
        return False
    for w in pool:
        if abs(len(w) - len(tok)) <= 1 and sum(1 for a, b in zip(tok, w) if a != b) <= 1 and len(w) >= 5:
            return True
    return False

rows = json.load(open('bank_tagged.json'))
res = []
for r in rows:
    toks = [w for w in norm(r['stem']).split() if len(w) >= 4 and w not in STOP]
    if not toks:
        res.append(0.0)
        continue
    hit = 0
    for w in toks:
        if w in btoks:
            hit += 1
    res.append(hit / len(toks))

for r, ratio in zip(rows, res):
    r['book_vocab_ratio'] = round(ratio, 2)

cov = [x for x in rows if x['book_vocab_ratio'] >= 0.6]
low = [x for x in rows if x['book_vocab_ratio'] < 0.4]
print('questions with >=60%% of their content words found in the book:', len(cov))
print('questions with <40%% found (topic likely outside book):', len(low))
for x in low[:6]:
    print('  ', x['pdf_page'], x['n'], x['stem'][:90])
json.dump(rows, open('bank_tagged.json', 'w'), ensure_ascii=False)
