import re, json, unicodedata
DUMP='/tmp/src_qb_three_sources-c0d04c46.txt'
raw=open(DUMP,encoding='utf-8',errors='ignore').read()
BIDI=''.join(chr(c) for c in [0x200b,0x200c,0x200d,0x200e,0x200f,0x061c,0x202a,0x202b,0x202c,0x202d,0x202e,0x2066,0x2067,0x2068,0x2069])
for ch in BIDI: raw=raw.replace(ch,'')
pages=raw.split('\f')
def norm(s):
    s=unicodedata.normalize('NFKC',s)
    s=re.sub(r'[\u064b-\u0652\u0640]','',s)
    s=s.replace('أ','ا').replace('إ','ا').replace('آ','ا').replace('ى','ي').replace('ة','ه')
    s=re.sub(r'[^\u0621-\u064A0-9]+',' ',s)
    return re.sub(r'\s+',' ',s).strip()
QRE=re.compile(r'\.\s?(\d{1,4})\s*(?=[\u0621-\u064A])')
qs=[]
for pi,pg in enumerate(pages,1):
    ms=list(QRE.finditer(pg))
    for k,m in enumerate(ms):
        start=m.end(); end=ms[k+1].start() if k+1<len(ms) else len(pg)
        chunk=pg[start:end]
        b=chunk.find('[')
        stem=chunk[:b] if b>0 else chunk[:220]
        stem=re.sub(r'\s+',' ',stem).strip()
        tag=''
        if b>=0:
            e=chunk.find(']',b)
            t=chunk[b:e+1] if e>0 else ''
            if 'مصدر' in t: tag='المصدر'
            elif 'متحان' in t: tag='الامتحان'
            elif 'ضواء' in t: tag='الأضواء'
        if len(stem)<15: continue
        qs.append({'pdf_page':pi,'n':int(m.group(1)),'stem':stem,'tag':tag})
print('extracted questions:',len(qs))
uniq={}
for q in qs:
    k=norm(q['stem']); uniq[k]=uniq.get(k,0)+1
print('unique normalized stems in file:',len(uniq))
print('repeat stems inside file:',sum(v-1 for v in uniq.values() if v>1))
IMG=re.compile(r'صورة|أمامك|الشكل|خريطة|الجدول|المخطط|بالرسم')
print('stems that need an image/figure:',sum(1 for q in qs if IMG.search(q['stem'])))
from collections import Counter
print('tags:',Counter(q['tag'] for q in qs).most_common())
json.dump(qs,open('bank_questions.json','w'),ensure_ascii=False)
