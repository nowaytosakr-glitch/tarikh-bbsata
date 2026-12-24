import re, json, unicodedata

DUMP='/tmp/src_qb_three_sources-c0d04c46.txt'
raw=open(DUMP,encoding='utf-8',errors='ignore').read()
BIDI=''.join(chr(c) for c in [0x200b,0x200c,0x200d,0x200e,0x200f,0x061c,0x202a,0x202b,0x202c,0x202d,0x202e,0x2066,0x2067,0x2068,0x2069])
def clean(s):
    for ch in BIDI: s=s.replace(ch,'')
    return s
pages=[clean(p) for p in raw.split('\f')]
QRE=re.compile(r'\.\s?(\d{1,4})\s*(?=[\u0621-\u064A])')
IMG=re.compile(r'صورة|الشكل|شكل|خريطة|أمامك|بالرسم|الجدول|المخطط')
rows=[]
for i,pg in enumerate(pages,1):
    marks=[int(m.group(1)) for m in QRE.finditer(pg)]
    if not marks: continue
    imgs=len(IMG.findall(pg))
    heads=re.findall(r'(الوحدة\s+[^\n]{0,30}|الدرس\s+[^\n]{0,40})',pg)
    rows.append({'pdf_page':i,'q_count':len(marks),'first':marks[0],'last':marks[-1],'img_mentions':imgs,'heads':list(dict.fromkeys(heads))[:3]})
total=sum(r['q_count'] for r in rows)
print('pages with questions:',len(rows))
print('total question markers:',total)
print('pages with image references:',sum(1 for r in rows if r['img_mentions']))
print()
for r in rows:
    print('%3d  %4d  %4d-%-4d  %3d  %s'%(r['pdf_page'],r['q_count'],r['first'],r['last'],r['img_mentions'],' | '.join(r['heads'])[:60]))
json.dump(rows,open('bank_pages.json','w'),ensure_ascii=False,indent=1)
