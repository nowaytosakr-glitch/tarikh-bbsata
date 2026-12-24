import json, re

def load(p):
    s = open(p, encoding='utf-8').read()
    return json.loads(s[s.index('{'):s.rindex('}')+1])

D = load('/workspace/app/data.js')

def boxes():
    for i, b in enumerate(D['g1']['lessons']):
        yield 'g1', 'lesson', i, b
    for i, b in enumerate(D['g1']['exams']):
        yield 'g1', 'exam', i, b
    idx = 0
    for u in D['g2']['units']:
        for l in u.get('lessons', []):
            yield 'g2', 'lesson', idx, l
            idx += 1
    for i, b in enumerate(D['g2']['exams']):
        yield 'g2', 'exam', i, b

seen = {}
pairs = {}
dups = []
for g, t, i, b in boxes():
    for x in (b.get('mcq') or []):
        norm = re.sub(r'\s+', ' ', (x.get('text') or '')).strip()
        if norm in seen:
            a = seen[norm]
            dups.append((a, (g, t, i)))
            key = (a[0], a[1], g, t)
            pairs[key] = pairs.get(key, 0) + 1
        else:
            seen[norm] = (g, t, i)

print('duplicate occurrences:', len(dups))
for k, v in sorted(pairs.items(), key=lambda x: -x[1]):
    print('  %s %s  <->  %s %s : %d' % (k[0], k[1], k[2], k[3], v))
print('distinct mcq texts:', len(seen))
