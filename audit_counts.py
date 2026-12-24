import json, re

def load(p):
    s = open(p, encoding='utf-8').read()
    return json.loads(s[s.index('{'):s.rindex('}')+1])

D = load('/workspace/app/data.js')
E = load('/workspace/app/explanations.js')

def g2_lesson(i):
    idx = 0
    for u in D['g2']['units']:
        for l in u.get('lessons', []):
            if idx == i:
                return l
            idx += 1
    return None

def boxes():
    for i, b in enumerate(D['g1']['lessons']):
        yield 'g1', 'lesson', i, b.get('title', ''), b
    for i, b in enumerate(D['g1']['exams']):
        yield 'g1', 'exam', i, b.get('title', ''), b
    idx = 0
    for u in D['g2']['units']:
        for l in u.get('lessons', []):
            yield 'g2', 'lesson', idx, l.get('title', ''), l
            idx += 1
    for i, b in enumerate(D['g2']['exams']):
        yield 'g2', 'exam', i, b.get('title', ''), b

rows = []
noquote = []
seen = {}
dups = []
for g, t, i, title, b in boxes():
    mcq = b.get('mcq') or []
    ess = b.get('essay') or []
    q = 0
    for x in mcq:
        k = '%s|%s|%d|%s' % (g, t, i, x.get('n'))
        e = E.get(k) or {}
        if e.get('quote'):
            q += 1
        else:
            noquote.append((k, (x.get('text') or '')[:40]))
        norm = re.sub(r'\s+', ' ', (x.get('text') or '')).strip()
        if norm in seen:
            dups.append((norm[:40], seen[norm], k))
        else:
            seen[norm] = k
    rows.append((g, t, i, title, len(mcq), q, len(ess)))

tot = {}
for g in ('g1', 'g2'):
    for t in ('lesson', 'exam'):
        rs = [r for r in rows if r[0] == g and r[1] == t]
        tot[(g, t)] = (sum(r[4] for r in rs), sum(r[5] for r in rs), sum(r[6] for r in rs))

print('SUMMARY (mcq, mcq_with_quote, essay)')
for k, v in tot.items():
    print(' ', k, v)
for g in ('g1', 'g2'):
    print(g, 'mcq', sum(v[0] for k, v in tot.items() if k[0] == g),
          'with_quote', sum(v[1] for k, v in tot.items() if k[0] == g),
          'essay', sum(v[2] for k, v in tot.items() if k[0] == g))
print('TOTAL mcq', sum(v[0] for v in tot.values()), 'essay', sum(v[2] for v in tot.values()))
print('no quote count', len(noquote))
for x in noquote:
    print('   ', x)
print('dup count', len(dups))
for d in dups[:20]:
    print('   ', d)
print()
for r in rows:
    print('%-3s %-6s %2d | mcq %2d (quote %2d) | essay %2d | %s' % (r[0], r[1], r[2], r[4], r[5], r[6], r[3][:50]))
