/* تعلم التاريخ الوطني ببساطة — الخادم (Cloudflare Worker)
 * بوابة الطالب + نتايج الطلبة + طلبات الأكواد + لوحة الإدارة.
 * الأسرار: STUDENTS (KV) / SIGNING_KEY / ADMIN_KEY — تتضبط من Cloudflare، مش هنا.
 * مفتاح إجابات الاختيار من متعدد مبني من data.js (server/build.js) عشان التصحيح يحصل على السيرفر.
 */
const ALLOWED = [
  'https://nowaytosakr-glitch.github.io',
  'https://tarikh-bbsata.pages.dev'
];
const KEYS = {"g1|lesson|0":"110001311320002","g1|lesson|1":"312022323200100","g1|lesson|2":"331232330302100","g1|lesson|3":"131012320123000","g1|lesson|4":"320230321031000","g1|lesson|5":"010131022002000","g1|lesson|6":"102132213232000","g1|lesson|7":"213021313032000","g1|lesson|8":"003101221123000","g1|exam|0":"02300332333","g1|exam|1":"02123221223","g1|exam|2":"13323131121","g1|exam|3":"03232102310","g1|exam|4":"23002111001","g1|exam|5":"02222010010","g1|exam|6":"12111312222","g1|exam|7":"131121311","g1|exam|8":"0130011013","g1|exam|9":"13330130203","g1|exam|10":"12230132222","g1|exam|11":"0002330331","g1|exam|12":"2333023130","g1|exam|13":"32201201132","g2|lesson|0":"33333122212313301","g2|lesson|1":"22123201001102011121","g2|lesson|2":"110011033112011102","g2|lesson|3":"1323120000000113112","g2|lesson|4":"23331200101031011320","g2|lesson|5":"10100221012111211031011","g2|lesson|6":"21301213020231301321222013","g2|lesson|7":"113001301201301220231201","g2|lesson|8":"3101321020","g2|lesson|9":"030221021031030121","g2|lesson|10":"01011120030113","g2|lesson|11":"0220011123","g2|lesson|12":"303331100","g2|lesson|13":"1221122312","g2|exam|0":"11301301230322011200112031","g2|exam|1":"320001","g2|exam|2":"1312110","g2|exam|3":"020111","g2|exam|4":"1203021111","g2|exam|5":"02100112221","g2|exam|6":"20110121211","g2|exam|7":"03030200120","g2|exam|8":"230131131032","g2|exam|9":"0011120102010200","g2|exam|10":"2000120110","g2|exam|11":"130203103012021","g2|exam|12":"10331211110","g2|exam|13":"01313112120","g2|exam|14":"101000222","g2|exam|15":"0102310020100121322101010210021111301031232","g2|exam|16":"2120201331222302232311122200013320121211013","g2|exam|17":"0122101111213021023313021032302030000103312","g2|exam|18":"23120022111101110","g2|exam|19":"103320323312121311203022","g2|exam|20":"3101332110302130132012303102310","g2|exam|21":"1113001210210112300113001","g2|exam|22":"200101022101223","g2|exam|23":"103302110030110103","g2|exam|24":"01200211133002011132","g2|exam|25":"12031312020321202110333111132","g2|exam|26":"11331231101031031030021001310301213120222131112","g2|exam|27":"31210011121211002202230110313200131313111","g2|exam|28":"2212310310211102103201100302111223011102330110121","g2|exam|29":"01100","g2|exam|30":"001101003230110001110011100110001","g2|exam|31":"000101221301130211111002310122221011","g2|exam|32":"2303310221211003330213","g2|exam|33":"2332012103211130000311","g2|exam|34":"00113112101001223003011230222230010223131010023020120201001","g2|exam|35":"2302101201011101310111201311110121100132","g2|exam|36":"202302113201130121121311","g2|exam|37":"301021201001030133110011313102031012312011","g2|exam|38":"32200331320131103201033211013111110121131","g2|exam|39":"2220001121002123233110","g2|exam|40":"2211111212111","g2|exam|41":"222313000000321102113132120111320","g2|exam|42":"3120021012","g2|exam|43":"0321221101123201","g2|exam|44":"23113110","g2|exam|45":"1111212020","g2|exam|46":"0322112221"};
const UNITS = {"g2|lesson|0":0,"g2|lesson|1":0,"g2|lesson|2":0,"g2|lesson|3":0,"g2|lesson|4":1,"g2|lesson|5":1,"g2|lesson|6":1,"g2|lesson|7":1,"g2|lesson|8":1,"g2|lesson|9":2,"g2|lesson|10":2,"g2|lesson|11":2,"g2|lesson|12":2,"g2|lesson|13":2};

/* ---------- نوع الاشتراك ----------
 * 'all' = المقرر كامل (وده الافتراضي لأي كود قديم أو توكن قديم مش شايل نوع).
 * 'unit' = وحدة واحدة: دروسها + امتحانات دروسها، ومفيش امتحانات شاملة ولا بنك أسئلة.
 */
function planOf(rec) { return rec && rec.plan === 'unit' ? 'unit' : 'all'; }
function unitIdxOf(rec) {
  const m = { u1: 0, u2: 1, u3: 2 };
  const k = String((rec && rec.unit) || 'u1');
  return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : 0;
}
function quizInPlan(rec, grade, type, idx) {
  if (planOf(rec) !== 'unit') return true;
  if (grade !== 'g2') return false;
  if (type !== 'lesson') return false;
  const u = UNITS['g2|lesson|' + idx];
  return u !== undefined && Number(u) === unitIdxOf(rec);
}

function cors(o) {
  const isPreview = /^https:\/\/[a-z0-9-]+\.tarikh-bbsata\.pages\.dev$/.test(String(o || ''));
  const ok = ALLOWED.includes(o) || isPreview;
  return {
    'Access-Control-Allow-Origin': ok ? o : ALLOWED[0],
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

/* ---------- طبقة التخزين: D1 أولًا وKV احتياطي ----------
 * كل قراءة تروح D1، ولو D1 مش موجود أو رجّع خطأ نروح KV.
 * كل كتابة تروح D1، ولو نجحت بنكتب KV كمان (احتياطي) طول ما cfg:d1dual مش '0'.
 * فشل الكتابة على KV (حد الخطة مثلًا) مش بيفشّل الطلب طول ما D1 نجح — بيتسجل في اللوج بس.
 * مفاتيح الحماية من التكرار (rl:/b:) بتبقى على KV لأن لها صلاحية زمنية.
 */
let SCHEMA_READY = null;
async function ensureSchema(db) {
  if (!SCHEMA_READY) {
    SCHEMA_READY = db.prepare('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, ts INTEGER NOT NULL)').run()
      .then(() => db.prepare('CREATE INDEX IF NOT EXISTS kv_k ON kv(k)').run())
      .catch((e) => { SCHEMA_READY = null; throw e; });
  }
  return SCHEMA_READY;
}
function makeStore(env) {
  const K = env.STUDENTS;
  const db = env.DB || null;
  const d1 = {
    async get(k) {
      await ensureSchema(db);
      const r = await db.prepare('SELECT v FROM kv WHERE k = ?1').bind(k).first();
      return r ? r.v : null;
    },
    async put(k, v) {
      await ensureSchema(db);
      await db.prepare('INSERT INTO kv (k, v, ts) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = ?2, ts = ?3').bind(k, v, Date.now()).run();
    },
    async del(k) {
      await ensureSchema(db);
      await db.prepare('DELETE FROM kv WHERE k = ?1').bind(k).run();
    },
    async list(prefix, cursor) {
      await ensureSchema(db);
      const like = prefix.replace(/[\\%_]/g, (m) => '\\' + m) + '%';
      const st = cursor
        ? db.prepare("SELECT k FROM kv WHERE k LIKE ?1 ESCAPE '\\' AND k > ?2 ORDER BY k LIMIT 1000").bind(like, cursor)
        : db.prepare("SELECT k FROM kv WHERE k LIKE ?1 ESCAPE '\\' ORDER BY k LIMIT 1000").bind(like);
      const rows = (await st.all()).results || [];
      const keys = rows.map((r) => ({ name: r.k }));
      return { keys: keys, list_complete: keys.length < 1000, cursor: keys.length ? keys[keys.length - 1].name : undefined };
    }
  };
  const kvOnly = (k, opts) => (opts && opts.expirationTtl) || /^(rl|b):/.test(k);
  /* المرآة على KV شغالة افتراضيًا، وتتقفل لو المفتاح cfg:d1dual = '0'.
   * بيتقرأ مرة كل ٦٠ ثانية لكل نسخة؛ ولو قراءته نفسها فشلت بيفضل شغال. */
  let dualCache = { v: true, at: 0 };
  async function dualOn() {
    const now = Date.now();
    if (now - dualCache.at < 60000) return dualCache.v;
    let v = true;
    try {
      const flag = await K.get('cfg:d1dual');
      if (flag === '0' || flag === 0) v = false;
    } catch (e) {}
    dualCache = { v: v, at: now };
    return v;
  }
  return {
    async get(k) {
      if (db && !kvOnly(k)) {
        try { const v = await d1.get(k); if (v !== null) return v; } catch (e) {}
      }
      return K.get(k);
    },
    async put(k, v, opts) {
      let ok = false;
      if (db && !kvOnly(k, opts)) {
        try { await d1.put(k, v); ok = true; } catch (e) { ok = false; }
      }
      if (!ok || await dualOn()) {
        try {
          await K.put(k, v, opts);
        } catch (e) {
          /* D1 نجح: فشل المرآة على KV (حد الكتابة، KV واقف) ميفشّلش الطلب.
           * بنكتبه في اللوج بصمت والطالب ميشوفش خطأ. */
          if (ok) {
            try { console.warn('kv-mirror-failed', k, String((e && e.message) || e)); } catch (e2) {}
            return undefined;
          }
          throw e; /* D1 وKV الاتنين فشلوا — هنا الخطأ حقيقي */
        }
      }
      return undefined;
    },
    async delete(k) {
      if (db && !kvOnly(k)) { try { await d1.del(k); } catch (e) {} }
      return K.delete(k);
    },
    async list(o) {
      o = o || {};
      const prefix = o.prefix || '';
      const cursor = o.cursor || '';
      if (!db) return K.list(o);
      let names = [];
      try { const r = await d1.list(prefix, cursor); names = r.keys.map((x) => x.name); } catch (e) { return K.list(o); }
      try {
        const all = [];
        let cur;
        let guard = 0;
        do {
          const r = await K.list({ prefix: prefix, cursor: cur });
          for (const k of r.keys) all.push(k.name);
          cur = r.list_complete ? null : r.cursor;
          guard++;
        } while (cur && guard < 10);
        const set = {};
        for (const n of all.concat(names)) set[n] = 1;
        names = Object.keys(set).sort();
      } catch (e) {}
      names = names.filter((n) => !cursor || n > cursor).sort();
      const page = names.slice(0, 1000);
      return { keys: page.map((n) => ({ name: n })), list_complete: page.length < 1000, cursor: page.length ? page[page.length - 1] : undefined };
    }
  };
}
function kv(env) { return makeStore(env); }

const json = (o, s, h) => new Response(JSON.stringify(o), { status: s || 200, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, h) });

async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function hmac(payload, key) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(payload));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64e(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64d(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(s)))); }
function genCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(8));
  let out = '';
  for (let i = 0; i < 8; i++) { out += A[b[i] % A.length]; if (i === 3) out += '-'; }
  return out;
}
function genTracking() {
  const A = '0123456789';
  const b = crypto.getRandomValues(new Uint8Array(6));
  let out = '';
  for (let i = 0; i < 6; i++) out += A[b[i] % 10];
  return out;
}
async function makeToken(name, key, days, extra) {
  const p = b64e(Object.assign({ n: name, e: Date.now() + (days || 180) * 86400000 }, extra || {}));
  return p + '.' + (await hmac(p, key));
}
async function readToken(t, key) {
  if (!t || t.indexOf('.') < 0) return null;
  const [p, s] = t.split('.');
  if ((await hmac(p, key)) !== s) return null;
  try { const d = b64d(p); if (!d.e || d.e < Date.now()) return null; return d; } catch (e) { return null; }
}
function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) : s; }
function digitsOnly(p) { return String(p || '').replace(/[^0-9]/g, ''); }
function phoneKey(p) { return digitsOnly(p).slice(-10); }

/* ---------------- نافذة الأسبوع المجاني ---------------- */
const FREE_DEFAULT = { enabled: false, start: 0, end: 0, units: ['u1', 'u2'], exams: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25] };

/* ---------- الفتح الحر: ٧ أيام من أول دخول لكل زائر ----------
 * البداية بتتحفظ على السيرفر ومربوطة ببصمة مشفّرة للشبكة، عشان مسح بيانات
 * المتصفح ما يرجّعش العدّاد لصفر. التحقق دائمًا من السيرفر، الواجهة بتعرض بس.
 */
const TRIAL_DAYS = 7;
const STUDENT_DAYS = 3650; /* الكود المدفوع مش بالعدّاد — التحكم في التفعيل من سجل الطالب */
function trialUntil(start) { return Number(start) + TRIAL_DAYS * 86400000; }
async function trialStart(env, id, ip) {
  /* الهوية = جهاز/متصفح (معرّف بيتولد من السيرفر). الـIP بيتسجل للتشخيص بس،
     عشان كل طالب يبقى له عدّاده — ومش بنربط التجربة بشبكة مشتركة زي المدرسة. */
  const ipHash = (await sha(String(ip || '') + '|' + String(env.SIGNING_KEY || 'x'))).slice(0, 24);
  if (id) {
    const raw = await kv(env).get('tr:' + id);
    if (raw) { try { return JSON.parse(raw); } catch (e) {} }
  }
  const now = Date.now();
  const nid = 't' + now.toString(36) + Math.random().toString(36).slice(2, 8);
  const rec = { id: nid, start: now, ip: ipHash, seen: now };
  await kv(env).put('tr:' + nid, JSON.stringify(rec));
  return rec;
}
/* مفاتيح الميزات — بتتغير من الإدارة من غير إعادة بناء ولا نشر */
const FLAGS_DEFAULT = { finalReview: false };
async function flagsGet(env) {
  let f = null;
  try { f = JSON.parse((await kv(env).get('cfg:flags')) || 'null'); } catch (e) { f = null; }
  const out = Object.assign({}, FLAGS_DEFAULT, f || {});
  Object.keys(out).forEach(k => { out[k] = !!out[k]; });
  return out;
}
async function freeCfg(env) {
  let c = null;
  try { c = JSON.parse((await kv(env).get('cfg:freeweek')) || 'null'); } catch (e) { c = null; }
  const cfg = Object.assign({}, FREE_DEFAULT, c || {});
  cfg.units = Array.isArray(cfg.units) ? cfg.units.map(String) : FREE_DEFAULT.units.slice();
  cfg.exams = Array.isArray(cfg.exams) ? cfg.exams.map(Number).filter(x => !isNaN(x)) : [];
  cfg.start = Number(cfg.start) || 0;
  cfg.end = Number(cfg.end) || 0;
  cfg.enabled = !!cfg.enabled;
  return cfg;
}
function freeState(cfg) {
  const now = Date.now();
  const active = !!(cfg.enabled && cfg.start && cfg.end && now >= cfg.start && now < cfg.end);
  return { enabled: cfg.enabled, start: cfg.start, end: cfg.end, active: active, until: cfg.end, units: cfg.units, exams: cfg.exams };
}
/* يوم القاهرة بصيغة YYYYMMDD — لتطبيق قاعدة: طلب واحد لكل طالب في اليوم */
function cairoDay(ts) { return new Date(ts + 2 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, ''); }
/* مفتاح المالك: من هيدر Authorization: Bearer أو X-Admin-Key أو من جسم الطلب (لوحة الإدارة) */
function adminKeyFrom(req, body) {
  const h = req.headers.get('Authorization') || '';
  if (h.toLowerCase().indexOf('bearer ') === 0) return { key: h.slice(7).trim(), via: 'header' };
  const x = req.headers.get('X-Admin-Key');
  if (x) return { key: String(x).trim(), via: 'header' };
  return { key: String((body && body.key) || ''), via: 'panel' };
}
/* رقم المتابعة -> معرّف الطلب (مع بحث احتياطي لو لسه ماوصلش لنسخة KV المحلية) */
async function idByTracking(env, trk) {
  if (!trk) return '';
  const direct = (await kv(env).get('t:' + trk)) || '';
  if (direct) return direct;
  let cursor;
  do {
    const r = await kv(env).list({ prefix: 'q:', cursor: cursor });
    for (const k of r.keys) {
      const raw = await kv(env).get(k.name);
      if (!raw) continue;
      try { const q = JSON.parse(raw); if (String(q.tracking) === String(trk)) return q.id; } catch (e) {}
    }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return '';
}
async function audit(env, entry) {
  const k = 'a:' + String(entry.t).padStart(15, '0') + ':' + Math.random().toString(36).slice(2, 6);
  await kv(env).put(k, JSON.stringify(entry));
}
/* إصدار كود لطلب — مستخدم من اللوحة ومن /admin/issue */
async function issueFor(env, id, via, plan, unit) {
  const raw = await kv(env).get('q:' + id);
  if (!raw) return { ok: false, error: 'notfound' };
  const qrec = JSON.parse(raw);
  if (qrec.code) return { ok: true, request: qrec, already: true };
  const now0 = Date.now();
  /* كود واحد لكل رقم موبايل: لو الرقم له كود قبل كده، نرجّع نفسه ونسجّل الطلب كمكرر */
  const pk = phoneKey(qrec.phone);
  if (pk) {
    let sid = (await kv(env).get('p:' + pk)) || '';
    if (!sid) {
      /* بحث احتياطي لو الفهرس لسه ماانتشرش: أي طلب قديم بنفس الرقم وله كود */
      let cursor;
      do {
        const rr = await kv(env).list({ prefix: 'q:', cursor: cursor });
        for (const k of rr.keys) {
          const rawq = await kv(env).get(k.name);
          if (!rawq) continue;
          try {
            const q2 = JSON.parse(rawq);
            if (q2.id !== qrec.id && phoneKey(q2.phone) === pk && q2.code && q2.studentId) { sid = q2.studentId; break; }
          } catch (e) {}
        }
        cursor = rr.list_complete ? null : rr.cursor;
      } while (cursor && !sid);
      if (sid) await kv(env).put('p:' + pk, sid);
    }
    if (sid) {
      const sraw = await kv(env).get('s:' + sid);
      if (sraw) {
        const srec = JSON.parse(sraw);
        qrec.status = 'issued';
        qrec.code = srec.code;
        qrec.studentId = sid;
        qrec.duplicate = true;
        qrec.duplicateOf = srec.id;
        qrec.issuedAt = now0;
        qrec.issuedBy = via;
        await kv(env).put('q:' + id, JSON.stringify(qrec));
        await audit(env, { t: now0, action: 'issue_duplicate', reqId: id, tracking: qrec.tracking, student: qrec.name, code: srec.code, via: via });
        return { ok: true, request: qrec, student: srec, duplicate: true };
      }
    }
  }
  let code = genCode();
  let guard = 0;
  while (await kv(env).get('c:' + (await sha(code))) && guard++ < 5) code = genCode();
  const sid = crypto.randomUUID();
  const now = Date.now();
  const srec = { id: sid, name: qrec.name, code: code, active: true, created: now, logins: 0, phone: qrec.phone, grade: qrec.grade };
  if (plan === 'unit') { srec.plan = 'unit'; srec.unit = String(unit || 'u1'); }
  else { srec.plan = 'all'; }
  if (qrec.guardianName) srec.guardianName = qrec.guardianName;
  if (qrec.guardianPhone) srec.guardianPhone = qrec.guardianPhone;
  await kv(env).put('s:' + sid, JSON.stringify(srec));
  await kv(env).put('c:' + (await sha(code)), sid);
  qrec.status = 'issued'; qrec.code = code; qrec.studentId = sid;
  qrec.issuedAt = now; qrec.issuedBy = via;
  await kv(env).put('q:' + id, JSON.stringify(qrec));
  if (phoneKey(qrec.phone)) await kv(env).put('p:' + phoneKey(qrec.phone), sid);
  await audit(env, { t: now, action: 'issue', reqId: id, tracking: qrec.tracking, student: qrec.name, code: code, via: via });
  return { ok: true, request: qrec, student: srec };
}

/* سجل محاولة على السيرفر. مفتاحه r:<studentId>:<ts> */
function resultKey(sid, ts) { return 'r:' + sid + ':' + String(ts).padStart(15, '0'); }
function publicResult(rec, isAdmin) {
  const out = {
    id: rec.id, sid: rec.sid, name: rec.name,
    grade: rec.grade, type: rec.type, idx: rec.idx, title: rec.title,
    mcq: rec.mcq, essay: rec.essay || null, final: rec.final,
    ts: rec.ts, edited: rec.edited || null
  };
  if (isAdmin) {
    out.answers = rec.answers || [];
    out.essayTexts = rec.essayTexts || [];
  }
  return out;
}
function recompute(rec) {
  const mcqScore = rec.mcq ? rec.mcq.score : 0;
  const mcqTotal = rec.mcq ? rec.mcq.total : 0;
  const essayScore = rec.essay ? rec.essay.score : 0;
  const essayMax = rec.essay ? rec.essay.max : 0;
  rec.final = { score: Math.round((mcqScore + essayScore) * 10) / 10, total: mcqTotal + essayMax };
  return rec;
}
async function allResults(env) {
  const out = [];
  let cursor;
  do {
    const r = await kv(env).list({ prefix: 'r:', cursor: cursor });
    for (const k of r.keys) {
      const raw = await kv(env).get(k.name);
      if (raw) { try { out.push(JSON.parse(raw)); } catch (e) {} }
    }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  out.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  return out;
}

async function handle(req, env) {
  const url = new URL(req.url);
  const H = cors(req.headers.get('Origin') || '');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
  if (url.pathname === '/health') {
    const st = { ok: true, v: 6, db: !!env.DB };
    if (env.DB) {
      try { await ensureSchema(env.DB); const r = await env.DB.prepare('SELECT count(*) AS n FROM kv').first(); st.rows = r ? r.n : 0; }
      catch (e) { st.dbError = String(e && e.message || e).slice(0, 120); }
    }
    return json(st, 200, H);
  }
  let body = {};
  if (req.method === 'POST') { try { body = await req.json(); } catch (e) { body = {}; } }

  /* ---------------- بوابة الطالب ---------------- */
  if (url.pathname === '/login') {
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) return json({ ok: false, error: 'empty' }, 400, H);
    const id = await kv(env).get('c:' + (await sha(code)));
    if (!id) return json({ ok: false, error: 'invalid' }, 401, H);
    const rec = JSON.parse((await kv(env).get('s:' + id)) || '{}');
    if (!rec.active) return json({ ok: false, error: 'revoked' }, 403, H);
    rec.lastLogin = Date.now(); rec.logins = (rec.logins || 0) + 1;
    await kv(env).put('s:' + id, JSON.stringify(rec));
    const token = await makeToken(rec.name, env.SIGNING_KEY, STUDENT_DAYS, { i: rec.id, pl: planOf(rec), u: rec.unit || '' });
    return json({ ok: true, name: rec.name, token: token, plan: planOf(rec), unit: rec.unit || '' }, 200, H);
  }

  if (url.pathname === '/verify') {
    const d = await readToken(url.searchParams.get('t'), env.SIGNING_KEY);
    if (!d) return json({ ok: false }, 401, H);
    if (d.r === 'owner') {
      const eff = (await kv(env).get('cfg:adminkey')) || env.ADMIN_KEY || '';
      const want = (await sha('owner:' + eff)).slice(0, 16);
      if (!eff || d.k !== want) return json({ ok: false }, 401, H);
      return json({ ok: true, name: 'المالك', owner: true }, 200, H);
    }
    if (!d.i) return json({ ok: false }, 401, H);
    const rec = JSON.parse((await kv(env).get('s:' + d.i)) || 'null');
    if (!rec || !rec.active) return json({ ok: false }, 401, H);
    if (d.f) {
      const fsx = freeState(await freeCfg(env));
      if (!fsx.active) return json({ ok: false, error: 'free_ended' }, 401, H);
      return json({ ok: true, name: rec.name, free: true, until: fsx.end, units: fsx.units, exams: fsx.exams }, 200, H);
    }
    return json({ ok: true, name: rec.name, plan: planOf(rec), unit: rec.unit || '' }, 200, H);
  }

  /* ---------------- الفتح الحر (٧ أيام من أول دخول) ---------------- */
  if (url.pathname === '/trial/start') {
    const ip = req.headers.get('CF-Connecting-IP') || req.headers.get('X-Forwarded-For') || '';
    const rec = await trialStart(env, String(body.id || ''), ip);
    const token = await makeToken('trial', env.SIGNING_KEY, STUDENT_DAYS, { tr: rec.id, st: rec.start });
    return json({ ok: true, id: rec.id, start: rec.start, until: trialUntil(rec.start), days: TRIAL_DAYS, token: token }, 200, H);
  }
  if (url.pathname === '/trial/status') {
    const d = await readToken(body.token || url.searchParams.get('t'), env.SIGNING_KEY);
    if (!d || !d.tr || !d.st) return json({ ok: false, error: 'auth' }, 401, H);
    let rec = null;
    try { rec = JSON.parse((await kv(env).get('tr:' + d.tr)) || 'null'); } catch (e) { rec = null; }
    const start = (rec && rec.start) ? Number(rec.start) : Number(d.st);
    if (rec) { rec.seen = Date.now(); await kv(env).put('tr:' + d.tr, JSON.stringify(rec)); }
    const until = trialUntil(start);
    return json({ ok: true, id: d.tr, start: start, until: until, days: TRIAL_DAYS, active: Date.now() < until, remaining: Math.max(0, until - Date.now()) }, 200, H);
  }
  if (url.pathname === '/flags') {
    return json(Object.assign({ ok: true }, await flagsGet(env)), 200, H);
  }

  if (url.pathname === '/free/config') {
    const fs1 = freeState(await freeCfg(env));
    return json({ ok: true, enabled: fs1.enabled, active: fs1.active, start: fs1.start, end: fs1.end, until: fs1.end, units: fs1.units, exams: fs1.exams }, 200, H);
  }

  if (url.pathname === '/free/join') {
    const fs2 = freeState(await freeCfg(env));
    if (!fs2.active) return json({ ok: false, error: 'closed' }, 403, H);
    const fname = clip(String(body.name || '').trim(), 60);
    const fphone = digitsOnly(body.phone);
    const fgrade = clip(String(body.grade || '').trim(), 30);
    if (fname.length < 3) return json({ ok: false, error: 'name' }, 400, H);
    if (fphone.length < 10) return json({ ok: false, error: 'phone' }, 400, H);
    const nowF = Date.now();
    const pkF = phoneKey(fphone);
    let sidF = await kv(env).get('p:' + pkF);
    let isNew = false;
    if (!sidF) {
      isNew = true;
      sidF = 'f' + nowF.toString(36) + Math.random().toString(36).slice(2, 8);
      const srecNew = { id: sidF, name: fname, phone: fphone, grade: fgrade, active: true, free: true, source: 'freeweek', createdAt: nowF, lastLogin: nowF, logins: 1 };
      await kv(env).put('s:' + sidF, JSON.stringify(srecNew));
      await kv(env).put('p:' + pkF, sidF);
    } else {
      const srecOld = JSON.parse((await kv(env).get('s:' + sidF)) || '{}');
      if (srecOld.active === false) return json({ ok: false, error: 'revoked' }, 403, H);
      srecOld.lastLogin = nowF; srecOld.logins = (srecOld.logins || 0) + 1;
      if (!srecOld.name && fname) srecOld.name = fname;
      await kv(env).put('s:' + sidF, JSON.stringify(srecOld));
    }
    if (isNew) {
      const ridF = 'fw' + nowF.toString(36) + Math.random().toString(36).slice(2, 6);
      const trkF = genTracking();
      const qrecF = { id: ridF, tracking: trkF, name: fname, phone: fphone, grade: fgrade, message: 'دخول مجاني (أسبوع)', status: 'issued', source: 'freeweek', createdAt: nowF, issuedAt: nowF };
      await kv(env).put('q:' + ridF, JSON.stringify(qrecF));
      await kv(env).put('t:' + trkF, ridF);
    }
    const daysF = Math.max(1, Math.ceil((fs2.end - nowF) / 86400000) + 1);
    const tokenF = await makeToken(fname, env.SIGNING_KEY, daysF, { i: sidF, f: 1 });
    return json({ ok: true, name: fname, token: tokenF, until: fs2.end, units: fs2.units, exams: fs2.exams }, 200, H);
  }

  /* تسجيل خفيف لأولى ثانوي: اسم + رقم بس، من غير كود. بيرجّع توكن طالب عادي
     عشان النتايج والتقدم يتخزنوا على حسابه زي أي طالب. */
  if (url.pathname === '/g1/join') {
    const gname = clip(String(body.name || '').trim(), 60);
    const gphone = digitsOnly(body.phone);
    if (gname.length < 3) return json({ ok: false, error: 'name' }, 400, H);
    if (gphone.length < 10) return json({ ok: false, error: 'phone' }, 400, H);
    const nowG = Date.now();
    const pkG = phoneKey(gphone);
    let sidG = await kv(env).get('p:' + pkG);
    let fresh = false;
    if (!sidG) {
      fresh = true;
      sidG = 'g' + nowG.toString(36) + Math.random().toString(36).slice(2, 8);
      const recG = { id: sidG, name: gname, phone: gphone, grade: 'g1', plan: 'all', active: true, free: true, source: 'g1free', createdAt: nowG, lastLogin: nowG, logins: 1 };
      await kv(env).put('s:' + sidG, JSON.stringify(recG));
      await kv(env).put('p:' + pkG, sidG);
    } else {
      const oldG = JSON.parse((await kv(env).get('s:' + sidG)) || '{}');
      if (oldG.active === false) return json({ ok: false, error: 'revoked' }, 403, H);
      oldG.lastLogin = nowG; oldG.logins = (oldG.logins || 0) + 1;
      if (!oldG.name && gname) oldG.name = gname;
      await kv(env).put('s:' + sidG, JSON.stringify(oldG));
    }
    const tokenG = await makeToken(gname, env.SIGNING_KEY, STUDENT_DAYS, { i: sidG, pl: 'all', u: '', g: 'g1' });
    return json({ ok: true, name: gname, token: tokenG, plan: 'all', fresh: fresh }, 200, H);
  }

  if (url.pathname === '/owner') {
    const eff = (await kv(env).get('cfg:adminkey')) || env.ADMIN_KEY || '';
    if (!eff || String(body.key || '') !== eff) return json({ ok: false, error: 'forbidden' }, 403, H);
    const kh = (await sha('owner:' + eff)).slice(0, 16);
    const token = await makeToken('المالك', env.SIGNING_KEY, 400, { r: 'owner', k: kh });
    return json({ ok: true, name: 'المالك', owner: true, token: token }, 200, H);
  }

  /* ---------------- نتايج الطالب (من التوكن بس) ---------------- */
  if (url.pathname === '/result/save') {
    const d = await readToken(body.token, env.SIGNING_KEY);
    if (!d || !d.i || d.r === 'owner') return json({ ok: false, error: 'auth' }, 401, H);
    const srec = JSON.parse((await kv(env).get('s:' + d.i)) || 'null');
    if (!srec || !srec.active) return json({ ok: false, error: 'auth' }, 401, H);
    const grade = body.grade === 'g2' ? 'g2' : 'g1';
    const type = body.type === 'exam' ? 'exam' : 'lesson';
    const idx = parseInt(body.idx, 10);
    if (!(idx >= 0)) return json({ ok: false, error: 'bad_idx' }, 400, H);
    /* كود الوحدة مش بيحفظ نتيجة برّا وحدته (مش مجرد قفل في الواجهة) */
    if (!quizInPlan(srec, grade, type, idx)) return json({ ok: false, error: 'scope' }, 403, H);
    const quizKey = grade + '|' + type + '|' + idx;
    const key = KEYS[quizKey];
    const chosen = Array.isArray(body.chosen) ? body.chosen.map(x => parseInt(x, 10)) : null;
    const total = key ? key.length : 0;
    let score = 0;
    const answers = [];
    if (chosen) {
      if (!key) return json({ ok: false, error: 'unknown_quiz' }, 400, H);
      if (chosen.length !== total) return json({ ok: false, error: 'bad_length', expected: total }, 400, H);
      for (let i = 0; i < total; i++) {
        const c = parseInt(key[i], 10);
        const a = chosen[i];
        if (a === c) score++;
        answers.push({ n: i + 1, chosen: a, correct: c });
      }
    }
    const essays = Array.isArray(body.essays) ? body.essays.slice(0, 40) : [];
    if (!chosen && !essays.length) return json({ ok: false, error: 'empty' }, 400, H);
    let essay = null;
    const essayTexts = [];
    if (essays.length) {
      let s = 0, max = 0;
      for (const e of essays) {
        const mx = Math.max(0, Math.min(20, parseFloat(e.max) || 0));
        const sc = Math.max(0, Math.min(mx, parseFloat(e.score) || 0));
        s += sc; max += mx;
        essayTexts.push({ qi: parseInt(e.qi, 10) || 0, text: clip(e.text, 2000), covered: parseInt(e.covered, 10) || 0, kp: parseInt(e.kp, 10) || 0 });
      }
      essay = { score: Math.round(s * 10) / 10, max: Math.round(max * 10) / 10, count: essays.length };
    }
    const ts = Date.now();
    const rec = recompute({
      id: 'res_' + ts.toString(36) + Math.random().toString(36).slice(2, 6),
      sid: srec.id, name: srec.name,
      grade: grade, type: type, idx: idx,
      title: clip(body.title, 160) || (grade + ' ' + type + ' ' + idx),
      mcq: chosen ? { score: score, total: total } : null,
      essay: essay, answers: answers, essayTexts: essayTexts,
      ts: ts, graded: 'server'
    });
    await kv(env).put(resultKey(srec.id, ts), JSON.stringify(rec));
    return json({ ok: true, result: publicResult(rec, false) }, 200, H);
  }

  if (url.pathname === '/results/mine') {
    const d = await readToken(url.searchParams.get('t'), env.SIGNING_KEY);
    if (!d || !d.i || d.r === 'owner') return json({ ok: false, error: 'auth' }, 401, H);
    const out = [];
    let cursor;
    do {
      const r = await kv(env).list({ prefix: 'r:' + d.i + ':', cursor: cursor });
      for (const k of r.keys) {
        const raw = await kv(env).get(k.name);
        if (raw) { try { out.push(publicResult(JSON.parse(raw), false)); } catch (e) {} }
      }
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
    out.sort((a, b) => b.ts - a.ts);
    return json({ ok: true, results: out.slice(0, 100) }, 200, H);
  }

  /* ---------------- طلبات الأكواد (عامة، محدودة المعدل) ---------------- */
  if (url.pathname === '/request/create') {
    const ip = req.headers.get('CF-Connecting-IP') || 'na';
    const bucket = 'rl:req:' + ip + ':' + Math.floor(Date.now() / 600000);
    const n = parseInt((await kv(env).get(bucket)) || '0', 10);
    if (n >= 6) return json({ ok: false, error: 'too_many' }, 429, H);
    await kv(env).put(bucket, String(n + 1), { expirationTtl: 900 });
    const name = clip(body.name, 80).trim();
    const phone = digitsOnly(body.phone);
    const grade = clip(body.grade, 40).trim();
    const msg = clip(body.message, 400).trim();
    if (name.length < 3) return json({ ok: false, error: 'name' }, 400, H);
    if (phone.length < 10) return json({ ok: false, error: 'phone' }, 400, H);
    if (!grade) return json({ ok: false, error: 'grade' }, 400, H);
    const ts = Date.now();
    /* طالب واحد = طلب واحد في اليوم: لو نفس الرقم له طلب النهاردة نرجّع نفس الطلب */
    const dayKey = 'd:' + cairoDay(ts) + ':' + (phoneKey(phone) || phone);
    const prevId = await kv(env).get(dayKey);
    if (prevId) {
      const prevRaw = await kv(env).get('q:' + prevId);
      if (prevRaw) {
        let prev = null;
        try { prev = JSON.parse(prevRaw); } catch (e) {}
        if (prev && prev.id) return json({ ok: true, id: prev.id, tracking: prev.tracking, status: prev.status, existing: true }, 200, H);
      }
    }
    const id = 'q_' + ts.toString(36) + Math.random().toString(36).slice(2, 6);
    const tracking = genTracking();
    const gname = clip(body.guardianName, 80).trim();
    const gphone = digitsOnly(body.guardianPhone);
    const rec = { id: id, name: name, phone: phone, grade: grade, message: msg, status: 'pending', tracking: tracking, ts: ts };
    if (gname) rec.guardianName = gname;
    if (gphone.length >= 10) rec.guardianPhone = gphone;
    await kv(env).put('q:' + id, JSON.stringify(rec));
    await kv(env).put('t:' + tracking, id);
    await kv(env).put(dayKey, id, { expirationTtl: 172800 });
    return json({ ok: true, id: id, tracking: tracking }, 200, H);
  }

  if (url.pathname === '/request/status') {
    let id = String(body.id || '').trim();
    const trk = String(body.tracking || '').replace(/[^0-9]/g, '');
    if (!id && trk) id = await idByTracking(env, trk);
    const phone = phoneKey(body.phone);
    if (!id || phone.length < 10) return json({ ok: false, error: 'args' }, 400, H);
    const raw = await kv(env).get('q:' + id);
    if (!raw) return json({ ok: false, error: 'notfound' }, 404, H);
    const rec = JSON.parse(raw);
    if (phoneKey(rec.phone) !== phoneKey(phone)) return json({ ok: false, error: 'notfound' }, 404, H);
    return json({ ok: true, status: rec.status, name: rec.name, code: rec.code || null, ts: rec.ts, tracking: rec.tracking }, 200, H);
  }

  /* ---------------- الدفع والتحويل (عامة، محدودة المعدل) ----------------
     الطالب بيحوّل على إنستا باي أو فودافون كاش، بيسجّل رقم العملية هنا،
     وأ/ عمرو بيأكد التحويل من شاشة المدفوعات فالكود بيطلع لوحده. */
  if (url.pathname === '/pay/create') {
    const ipP = req.headers.get('CF-Connecting-IP') || 'na';
    const bP = 'rl:pay:' + ipP + ':' + Math.floor(Date.now() / 600000);
    const nP = parseInt((await kv(env).get(bP)) || '0', 10);
    if (nP >= 6) return json({ ok: false, error: 'too_many' }, 429, H);
    await kv(env).put(bP, String(nP + 1), { expirationTtl: 900 });
    const pname = clip(body.name, 80).trim();
    const pphone = digitsOnly(body.phone);
    const pmethod = String(body.method || '').trim() === 'vodafone' ? 'vodafone' : 'instapay';
    const pop = digitsOnly(body.operation).slice(0, 40);
    const pgrade = clip(body.grade, 20).trim() || 'g2';
    const pkg = String(body.package || '').trim() === 'unit' ? 'unit' : 'all';
    const punit = clip(body.unit, 10).trim();
    const pnote = clip(body.note, 200).trim();
    if (pname.length < 3) return json({ ok: false, error: 'name' }, 400, H);
    if (pphone.length < 10) return json({ ok: false, error: 'phone' }, 400, H);
    if (pop.length < 4) return json({ ok: false, error: 'operation' }, 400, H);
    const tsP = Date.now();
    const idP = 'y_' + tsP.toString(36) + Math.random().toString(36).slice(2, 6);
    const trkP = genTracking();
    const recP = {
      id: idP, tracking: trkP, name: pname, phone: pphone, grade: pgrade,
      package: pkg, unit: pkg === 'unit' ? (/^u\d+$/.test(punit) ? punit : 'u1') : '',
      price: pkg === 'unit' ? 50 : 150,
      method: pmethod, operation: pop, note: pnote,
      status: 'pending', ts: tsP
    };
    await kv(env).put('y:' + idP, JSON.stringify(recP));
    await kv(env).put('yt:' + trkP, idP);
    return json({ ok: true, id: idP, tracking: trkP, price: recP.price }, 200, H);
  }

  if (url.pathname === '/pay/status') {
    let idP2 = String(body.id || '').trim();
    const trkP2 = String(body.tracking || '').replace(/[^0-9]/g, '');
    if (!idP2 && trkP2) idP2 = (await kv(env).get('yt:' + trkP2)) || '';
    const phP = phoneKey(body.phone);
    if (!idP2 || phP.length < 10) return json({ ok: false, error: 'args' }, 400, H);
    const rawP = await kv(env).get('y:' + idP2);
    if (!rawP) return json({ ok: false, error: 'notfound' }, 404, H);
    const recP2 = JSON.parse(rawP);
    if (phoneKey(recP2.phone) !== phP) return json({ ok: false, error: 'notfound' }, 404, H);
    return json({
      ok: true, status: recP2.status, name: recP2.name, price: recP2.price,
      package: recP2.package, code: recP2.code || null, upgraded: !!recP2.upgraded,
      tracking: recP2.tracking, ts: recP2.ts
    }, 200, H);
  }

  /* ---------------- محاولات الطلبة (بدون حساب) ----------------
     الطالب بيكتب اسمه قبل الامتحان، وكل محاولة بتتحفظ هنا على السيرفر
     عشان تفضل حتى لو قفل المتصفح، وتظهر لأ/ عمرو في شاشة المحاولات. */
  if (url.pathname === '/attempt/save') {
    const ipA = req.headers.get('CF-Connecting-IP') || 'na';
    const bA = 'rl:att:' + ipA + ':' + Math.floor(Date.now() / 600000);
    const nA = parseInt((await kv(env).get(bA)) || '0', 10);
    if (nA >= 60) return json({ ok: false, error: 'too_many' }, 429, H);
    await kv(env).put(bA, String(nA + 1), { expirationTtl: 900 });
    const nmA = clip(body.name, 60).trim();
    if (nmA.length < 2) return json({ ok: false, error: 'name' }, 400, H);
    const tsA = Date.now();
    const idA = 'at_' + tsA.toString(36) + Math.random().toString(36).slice(2, 6);
    const recA = {
      id: idA, name: nmA, phone: digitsOnly(body.phone).slice(0, 15),
      grade: clip(body.grade, 8), kind: clip(body.kind, 12), idx: parseInt(body.idx, 10) || 0,
      title: clip(body.title, 140),
      score: Math.max(0, parseInt(body.score, 10) || 0),
      total: Math.max(0, parseInt(body.total, 10) || 0),
      startedAt: parseInt(body.startedAt, 10) || 0,
      endedAt: parseInt(body.endedAt, 10) || tsA,
      ts: tsA
    };
    recA.correct = recA.score;
    recA.wrong = Math.max(0, recA.total - recA.score);
    recA.dur = recA.startedAt ? Math.max(0, Math.round((recA.endedAt - recA.startedAt) / 1000)) : 0;
    const keyA = 'at:' + String(tsA).padStart(13, '0') + '-' + idA;
    await kv(env).put(keyA, JSON.stringify(recA));
    return json({ ok: true, id: idA }, 200, H);
  }

  /* ---------------- زيارات المنصة (بدون أي بيانات شخصية) ----------------
     معرّف عشوائي في متصفح الزائر بس، ومفيش IP ولا اسم متخزّن. */
  if (url.pathname === '/visit/log') {
    const ipV = req.headers.get('CF-Connecting-IP') || 'na';
    const bV = 'rl:vis:' + ipV + ':' + Math.floor(Date.now() / 600000);
    const nV = parseInt((await kv(env).get(bV)) || '0', 10);
    if (nV >= 40) return json({ ok: false, error: 'too_many' }, 429, H);
    await kv(env).put(bV, String(nV + 1), { expirationTtl: 900 });
    const vidV = String(clip(body.vid, 40)).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!vidV) return json({ ok: false, error: 'vid' }, 400, H);
    const stageV = String(body.stage || 'open');
    const gradeV = String(body.grade || '') === 'g1' ? 'g1' : 'g2';
    const nameV = clip(body.name, 60).trim();
    const pageV = clip(body.page, 40);
    const devV = clip(body.dev, 30);
    const tsV = Date.now();
    let keyV = String(body.key || '').trim();
    if (stageV === 'open' || !keyV) {
      const idV = 'v_' + tsV.toString(36) + Math.random().toString(36).slice(2, 6);
      keyV = 'vs:' + String(tsV).padStart(13, '0') + '-' + idV;
      const recV = { id: idV, vid: vidV, grade: gradeV, name: nameV, page: pageV, dev: devV, intro: 0, exam: 0, done: 0, ts: tsV, day: cairoDay(tsV) };
      await kv(env).put(keyV, JSON.stringify(recV));
      return json({ ok: true, key: keyV }, 200, H);
    }
    const rawV = await kv(env).get(keyV);
    if (!rawV) return json({ ok: false, error: 'notfound' }, 404, H);
    let recV = null;
    try { recV = JSON.parse(rawV); } catch (e) { return json({ ok: false, error: 'bad' }, 400, H); }
    if (stageV === 'intro') recV.intro = 1;
    if (stageV === 'name') { recV.name = nameV; if (pageV) recV.page = pageV; if (devV) recV.dev = devV; }
    if (stageV === 'exam') recV.exam = 1;
    if (stageV === 'submit') { recV.exam = 1; recV.done = 1; }
    await kv(env).put(keyV, JSON.stringify(recV));
    return json({ ok: true }, 200, H);
  }

  /* ---------------- الإدارة ---------------- */
  if (url.pathname === '/admin/setup') {
    const existing = await kv(env).get('cfg:adminkey');
    if (existing) return json({ ok: false, error: 'already_set' }, 409, H);
    const k = String(body.key || '').trim();
    if (k.length < 8) return json({ ok: false, error: 'short' }, 400, H);
    await kv(env).put('cfg:adminkey', k);
    return json({ ok: true }, 200, H);
  }
  if (url.pathname === '/admin/status') {
    const existing = await kv(env).get('cfg:adminkey');
    return json({ ok: true, needsSetup: !existing }, 200, H);
  }
  if (url.pathname.indexOf('/admin/') === 0) {
    const auth = adminKeyFrom(req, body);
    const eff = (await kv(env).get('cfg:adminkey')) || env.ADMIN_KEY || '';
    const tokAdmin = (await kv(env).get('cfg:admintoken')) || '';
    const keyOk = (eff && auth.key === eff) || (tokAdmin && auth.key === tokAdmin);
    if (!keyOk) return json({ ok: false, error: 'forbidden' }, 403, H);
    const via = auth.via;
    const action = url.pathname.slice(7);
    if (action === 'list') {
      const out = [];
      let cursor;
      do {
        const r = await kv(env).list({ prefix: 's:', cursor: cursor });
        for (const k of r.keys) {
          const rec = JSON.parse((await kv(env).get(k.name)) || '{}');
          out.push({ id: rec.id, name: rec.name, code: rec.code || null, active: rec.active, created: rec.created, logins: rec.logins || 0, lastLogin: rec.lastLogin || null, plan: planOf(rec), unit: rec.unit || '', guardianName: rec.guardianName || '', guardianPhone: rec.guardianPhone || '' });
        }
        cursor = r.list_complete ? null : r.cursor;
      } while (cursor);
      out.sort((a, b) => (b.created || 0) - (a.created || 0));
      return json({ ok: true, students: out }, 200, H);
    }
    if (action === 'add') {
      const name = String(body.name || '').trim();
      if (!name) return json({ ok: false, error: 'name_required' }, 400, H);
      let code = String(body.code || '').trim().toUpperCase();
      if (!code) { do { code = genCode(); } while (await kv(env).get('c:' + (await sha(code)))); }
      const id = crypto.randomUUID();
      const rec = { id, name, code, active: true, created: Date.now(), logins: 0 };
      if (body.plan === 'unit') { rec.plan = 'unit'; rec.unit = String(body.unit || 'u1'); }
      else { rec.plan = 'all'; }
      const gnm = clip(body.guardianName, 80).trim();
      const gph = digitsOnly(body.guardianPhone);
      if (gnm) rec.guardianName = gnm;
      if (gph.length >= 10) rec.guardianPhone = gph;
      await kv(env).put('s:' + id, JSON.stringify(rec));
      await kv(env).put('c:' + (await sha(code)), id);
      return json({ ok: true, student: rec }, 200, H);
    }
    /* تغيير نوع اشتراك طالب موجود من غير إصدار كود جديد */
    if (action === 'student/plan') {
      const id = String(body.id || '');
      const raw = await kv(env).get('s:' + id);
      if (!raw) return json({ ok: false, error: 'notfound' }, 404, H);
      const rec = JSON.parse(raw);
      if (body.plan === 'unit') { rec.plan = 'unit'; rec.unit = String(body.unit || 'u1'); }
      else { rec.plan = 'all'; delete rec.unit; }
      await kv(env).put('s:' + id, JSON.stringify(rec));
      await audit(env, { t: Date.now(), action: 'plan_change', student: rec.name, plan: rec.plan, unit: rec.unit || '', via: via });
      return json({ ok: true, student: rec }, 200, H);
    }
    if (action === 'trial/set') {
      /* لاختبار العدّاد أو لتمديد تجربة طالب بعينه — مفتاح الإدارة فقط */
      const id = String(body.id || '');
      const raw = await kv(env).get('tr:' + id);
      if (!raw) return json({ ok: false, error: 'notfound' }, 404, H);
      const rec = JSON.parse(raw);
      const st = Number(body.start);
      if (!st || isNaN(st)) return json({ ok: false, error: 'bad_start' }, 400, H);
      rec.start = st;
      await kv(env).put('tr:' + id, JSON.stringify(rec));
      await audit(env, { t: Date.now(), action: 'trial_set', id: id, start: st, via: via });
      return json({ ok: true, trial: rec, until: trialUntil(st) }, 200, H);
    }
    if (action === 'flags/get') {
      return json({ ok: true, flags: await flagsGet(env) }, 200, H);
    }
    if (action === 'flags/set') {
      const cur = await flagsGet(env);
      const nx = Object.assign({}, cur);
      Object.keys(FLAGS_DEFAULT).forEach(function (k) {
        if (body[k] !== undefined) nx[k] = !!body[k];
      });
      await kv(env).put('cfg:flags', JSON.stringify(nx));
      await audit(env, { t: Date.now(), action: 'flags_set', flags: nx, via: via });
      return json({ ok: true, flags: nx }, 200, H);
    }
    if (action === 'student/guardian') {
      const id = String(body.id || '');
      const raw = await kv(env).get('s:' + id);
      if (!raw) return json({ ok: false, error: 'notfound' }, 404, H);
      const rec = JSON.parse(raw);
      const gnm = clip(body.guardianName, 80).trim();
      const gph = digitsOnly(body.guardianPhone);
      if (gnm) rec.guardianName = gnm; else delete rec.guardianName;
      if (gph.length >= 10) rec.guardianPhone = gph; else delete rec.guardianPhone;
      await kv(env).put('s:' + id, JSON.stringify(rec));
      await audit(env, { t: Date.now(), action: 'guardian_set', student: rec.name, via: via });
      return json({ ok: true, student: { id: rec.id, guardianName: rec.guardianName || '', guardianPhone: rec.guardianPhone || '' } }, 200, H);
    }
    if (action === 'revoke' || action === 'restore') {
      const id = String(body.id || '');
      const raw = await kv(env).get('s:' + id);
      if (!raw) return json({ ok: false, error: 'notfound' }, 404, H);
      const rec = JSON.parse(raw);
      rec.active = action === 'restore';
      await kv(env).put('s:' + id, JSON.stringify(rec));
      return json({ ok: true, student: rec }, 200, H);
    }
    /* حذف الطالب حذف كامل: الحساب + الكود + فهرس الرقم + كل المحاولات والنتايج
       (وجواها إجابات المقالي) + طلبات الكود المرتبطة + عدادات اليوم + سجل الإدارة.
       مفيش صف يتساب ورا الطالب. */
    if (action === 'delete') {
      const id = String(body.id || '');
      if (!id) return json({ ok: false, error: 'id' }, 400, H);
      const raw = await kv(env).get('s:' + id);
      const rec = raw ? JSON.parse(raw) : null;
      const del = { student: 0, code: 0, phoneIndex: 0, results: 0, requests: 0, dayCounters: 0, audit: 0 };
      const goneRequests = {};
      let cursor;

      /* ١) فهرس الكود */
      if (rec && rec.code) { await kv(env).delete('c:' + (await sha(rec.code))); del.code++; }

      /* ٢) فهرس رقم الموبايل — أي مفتاح p: بيشاور على الطالب ده */
      cursor = undefined;
      do {
        const r = await kv(env).list({ prefix: 'p:', cursor: cursor });
        for (const k of r.keys) {
          const v = await kv(env).get(k.name);
          if (v === id) { await kv(env).delete(k.name); del.phoneIndex++; }
        }
        cursor = r.list_complete ? null : r.cursor;
      } while (cursor);

      /* ٣) كل المحاولات والنتايج */
      cursor = undefined;
      do {
        const r = await kv(env).list({ prefix: 'r:' + id + ':', cursor: cursor });
        for (const k of r.keys) { await kv(env).delete(k.name); del.results++; }
        cursor = r.list_complete ? null : r.cursor;
      } while (cursor);

      /* ٤) طلبات الكود المرتبطة بالطالب (بالمعرّف أو بنفس الرقم) */
      cursor = undefined;
      do {
        const r = await kv(env).list({ prefix: 'q:', cursor: cursor });
        for (const k of r.keys) {
          const qraw = await kv(env).get(k.name);
          if (!qraw) continue;
          let q = null;
          try { q = JSON.parse(qraw); } catch (e) { q = null; }
          if (!q) continue;
          const sameStudent = !!(q.studentId && q.studentId === id);
          const samePhone = !!(rec && rec.phone && q.phone && phoneKey(q.phone) === phoneKey(rec.phone));
          if (!sameStudent && !samePhone) continue;
          if (q.tracking) await kv(env).delete('t:' + q.tracking);
          await kv(env).delete(k.name);
          goneRequests[q.id] = 1;
          del.requests++;
        }
        cursor = r.list_complete ? null : r.cursor;
      } while (cursor);

      /* ٥) عدادات اليوم اللي بتشاور على الطلبات دي */
      cursor = undefined;
      do {
        const r = await kv(env).list({ prefix: 'd:', cursor: cursor });
        for (const k of r.keys) {
          const v = await kv(env).get(k.name);
          if (v && goneRequests[v]) { await kv(env).delete(k.name); del.dayCounters++; }
        }
        cursor = r.list_complete ? null : r.cursor;
      } while (cursor);

      /* ٦) سجل الإدارة الخاص بالطالب (فيه اسمه وكوده) */
      if (rec) {
        cursor = undefined;
        do {
          const r = await kv(env).list({ prefix: 'a:', cursor: cursor });
          for (const k of r.keys) {
            const araw = await kv(env).get(k.name);
            if (!araw) continue;
            let a = null;
            try { a = JSON.parse(araw); } catch (e) { a = null; }
            if (!a) continue;
            const hit = (rec.code && a.code && a.code === rec.code) ||
                        (!rec.code && rec.name && a.student && a.student === rec.name) ||
                        (a.reqId && goneRequests[a.reqId]);
            if (hit) { await kv(env).delete(k.name); del.audit++; }
          }
          cursor = r.list_complete ? null : r.cursor;
        } while (cursor);
      }

      /* ٧) سجل الطالب نفسه */
      if (raw) { await kv(env).delete('s:' + id); del.student++; }
      return json({ ok: true, deleted: del }, 200, H);
    }
    /* فحص وجود أي صف بيخص نص معيّن — بيرجّع أعداد بس، مش بيانات.
       بيتستخدم للتأكد إن حذف طالب مسح كل حاجة (D1 + KV). */
    if (action === 'dbcount') {
      const q = String(body.q || '').trim();
      if (q.length < 4) return json({ ok: false, error: 'q_short' }, 400, H);
      const like = '%' + q.replace(/[\\%_]/g, (m) => '\\' + m) + '%';
      let keyRows = 0, valueRows = 0, kvRows = 0, hasDb = false;
      if (env.DB) {
        hasDb = true;
        const r1 = await env.DB.prepare("SELECT count(*) AS n FROM kv WHERE k LIKE ?1 ESCAPE '\\'").bind(like).first();
        const r2 = await env.DB.prepare("SELECT count(*) AS n FROM kv WHERE v LIKE ?1 ESCAPE '\\'").bind(like).first();
        keyRows = r1 ? r1.n : 0;
        valueRows = r2 ? r2.n : 0;
      }
      if (env.STUDENTS) {
        let cur;
        let guard = 0;
        do {
          const r = await env.STUDENTS.list({ prefix: '', cursor: cur });
          for (const k of r.keys) {
            const v = await env.STUDENTS.get(k.name);
            if ((k.name || '').indexOf(q) >= 0 || (v && String(v).indexOf(q) >= 0)) kvRows++;
          }
          cur = r.list_complete ? null : r.cursor;
          guard++;
        } while (cur && guard < 10);
      }
      return json({ ok: true, q: q, hasDb: hasDb, d1KeyRows: keyRows, d1ValueRows: valueRows, kvRows: kvRows }, 200, H);
    }
    if (action === 'results') {
      const all = await allResults(env);
      return json({ ok: true, results: all.map(r => publicResult(r, true)), count: all.length }, 200, H);
    }
    if (action === 'result/update') {
      const id = String(body.id || '');
      if (!id) return json({ ok: false, error: 'id' }, 400, H);
      const list = await allResults(env);
      const rec = list.find(r => r.id === id);
      if (!rec) return json({ ok: false, error: 'notfound' }, 404, H);
      if (rec.essay) {
        const mx = rec.essay.max;
        const v = Math.max(0, Math.min(mx, parseFloat(body.essayScore)));
        if (!isNaN(v)) rec.essay.score = Math.round(v * 10) / 10;
      }
      rec.edited = { at: Date.now(), by: 'owner' };
      recompute(rec);
      await kv(env).put(resultKey(rec.sid, rec.ts), JSON.stringify(rec));
      return json({ ok: true, result: publicResult(rec, true) }, 200, H);
    }
    if (action === 'result/delete') {
      const id = String(body.id || '');
      const list = await allResults(env);
      const rec = list.find(r => r.id === id);
      if (!rec) return json({ ok: false, error: 'notfound' }, 404, H);
      await kv(env).delete(resultKey(rec.sid, rec.ts));
      return json({ ok: true }, 200, H);
    }
    if (action === 'requests') {
      const out = [];
      let cursor;
      do {
        const r = await kv(env).list({ prefix: 'q:', cursor: cursor });
        for (const k of r.keys) {
          const raw = await kv(env).get(k.name);
          if (raw) { try { out.push(JSON.parse(raw)); } catch (e) {} }
        }
        cursor = r.list_complete ? null : r.cursor;
      } while (cursor);
      out.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      return json({ ok: true, requests: out }, 200, H);
    }
    if (action === 'request/issue') {
      const id = String(body.id || '');
      const r = await issueFor(env, id, via, body.plan, body.unit);
      if (!r.ok) return json(r, 404, H);
      return json({ ok: true, request: r.request, student: r.student || null }, 200, H);
    }
    if (action === 'pending') {
      const out = [];
      let cursor;
      do {
        const r = await kv(env).list({ prefix: 'q:', cursor: cursor });
        for (const k of r.keys) {
          const raw = await kv(env).get(k.name);
          if (!raw) continue;
          let q; try { q = JSON.parse(raw); } catch (e) { continue; }
          if (q.status !== 'pending') continue;
          out.push({ id: q.id, tracking: q.tracking, name: q.name, phone: q.phone, grade: q.grade, message: q.message || '', ts: q.ts });
        }
        cursor = r.list_complete ? null : r.cursor;
      } while (cursor);
      out.sort((a, b) => (a.ts || 0) - (b.ts || 0));
      return json({ ok: true, count: out.length, pending: out }, 200, H);
    }
    if (action === 'issue') {
      let id = String(body.id || '').trim();
      const trk = String(body.tracking || '').replace(/[^0-9]/g, '');
      if (!id && trk) id = await idByTracking(env, trk);
      if (!id) return json({ ok: false, error: 'args' }, 400, H);
      const r = await issueFor(env, id, via, body.plan, body.unit);
      if (!r.ok) return json(r, 404, H);
      return json({ ok: true, already: !!r.already, duplicate: !!r.duplicate, request: r.request }, 200, H);
    }
    if (action === 'pay/list') {
      const outP = [];
      let curP;
      do {
        const rrP = await kv(env).list({ prefix: 'y:', cursor: curP });
        for (const kP of rrP.keys) {
          const rawP3 = await kv(env).get(kP.name);
          if (!rawP3) continue;
          try {
            const y3 = JSON.parse(rawP3);
            outP.push({ id: y3.id, tracking: y3.tracking, name: y3.name, phone: y3.phone, grade: y3.grade,
              package: y3.package, unit: y3.unit || '', price: y3.price, method: y3.method,
              operation: y3.operation, note: y3.note || '', status: y3.status, ts: y3.ts,
              code: y3.code || null, upgraded: !!y3.upgraded });
          } catch (e) {}
        }
        curP = rrP.list_complete ? null : rrP.cursor;
      } while (curP);
      outP.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      const pend = outP.filter(x => x.status === 'pending');
      return json({ ok: true, payments: outP.slice(0, 200), pending: pend.length, count: outP.length }, 200, H);
    }
    if (action === 'pay/approve') {
      const idP4 = String(body.id || '').trim();
      const rawP4 = await kv(env).get('y:' + idP4);
      if (!rawP4) return json({ ok: false, error: 'notfound' }, 404, H);
      const y4 = JSON.parse(rawP4);
      if (y4.status === 'approved' && y4.code) return json({ ok: true, already: true, payment: y4 }, 200, H);
      const nowP4 = Date.now();
      const pk4 = phoneKey(y4.phone);
      const wantUnit = y4.package === 'unit';
      let sid4 = pk4 ? ((await kv(env).get('p:' + pk4)) || '') : '';
      let outCode = '';
      if (sid4) {
        const sraw4 = await kv(env).get('s:' + sid4);
        if (sraw4) {
          const s4 = JSON.parse(sraw4);
          s4.active = true;
          s4.paid = true;
          s4.paymentId = idP4;
          s4.paidAt = nowP4;
          if (wantUnit) { if (s4.plan !== 'all') { s4.plan = 'unit'; s4.unit = y4.unit || 'u1'; } }
          else { s4.plan = 'all'; delete s4.unit; }
          if (s4.phone && !s4.grade) s4.grade = y4.grade;
          await kv(env).put('s:' + sid4, JSON.stringify(s4));
          outCode = s4.code || '';
          y4.upgraded = true;
          y4.studentId = sid4;
        } else { sid4 = ''; }
      }
      if (!sid4) {
        let code4 = genCode();
        let g4 = 0;
        while (await kv(env).get('c:' + (await sha(code4))) && g4++ < 5) code4 = genCode();
        const sidNew = crypto.randomUUID();
        const sNew = { id: sidNew, name: y4.name, code: code4, active: true, created: nowP4, logins: 0,
          phone: y4.phone, grade: y4.grade, paid: true, paymentId: idP4, paidAt: nowP4 };
        if (wantUnit) { sNew.plan = 'unit'; sNew.unit = y4.unit || 'u1'; } else { sNew.plan = 'all'; }
        await kv(env).put('s:' + sidNew, JSON.stringify(sNew));
        await kv(env).put('c:' + (await sha(code4)), sidNew);
        if (pk4) await kv(env).put('p:' + pk4, sidNew);
        outCode = code4;
        y4.upgraded = false;
        y4.studentId = sidNew;
      }
      y4.status = 'approved';
      y4.code = outCode;
      y4.approvedAt = nowP4;
      y4.approvedBy = via;
      await kv(env).put('y:' + idP4, JSON.stringify(y4));
      await audit(env, { t: nowP4, action: 'pay_approve', payId: idP4, tracking: y4.tracking, student: y4.name, price: y4.price, upgraded: !!y4.upgraded, via: via });
      return json({ ok: true, payment: y4 }, 200, H);
    }
    if (action === 'pay/delete') {
      const idP6 = String(body.id || '').trim();
      const rawP6 = await kv(env).get('y:' + idP6);
      if (!rawP6) return json({ ok: false, error: 'notfound' }, 404, H);
      const y6 = JSON.parse(rawP6);
      if (y6.tracking) await kv(env).delete('yt:' + y6.tracking);
      await kv(env).delete('y:' + idP6);
      await audit(env, { t: Date.now(), action: 'pay_delete', payId: idP6, student: y6.name, via: via });
      return json({ ok: true }, 200, H);
    }
    if (action === 'pay/reject') {
      const idP5 = String(body.id || '').trim();
      const rawP5 = await kv(env).get('y:' + idP5);
      if (!rawP5) return json({ ok: false, error: 'notfound' }, 404, H);
      const y5 = JSON.parse(rawP5);
      y5.status = 'rejected';
      y5.rejectedAt = Date.now();
      y5.rejectedBy = via;
      await kv(env).put('y:' + idP5, JSON.stringify(y5));
      await audit(env, { t: y5.rejectedAt, action: 'pay_reject', payId: idP5, tracking: y5.tracking, student: y5.name, via: via });
      return json({ ok: true, payment: y5 }, 200, H);
    }
    if (action === 'visits') {
      const outV = [];
      let curV;
      do {
        const rrV = await kv(env).list({ prefix: 'vs:', cursor: curV });
        for (const kV of rrV.keys) {
          const rawV2 = await kv(env).get(kV.name);
          if (!rawV2) continue;
          try { outV.push(JSON.parse(rawV2)); } catch (e) {}
        }
        curV = rrV.list_complete ? null : rrV.cursor;
      } while (curV);
      outV.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      return json({ ok: true, visits: outV.slice(0, 5000), count: outV.length }, 200, H);
    }
    if (action === 'visits/purge') {
      if (String(body.confirm || '') !== 'yes') return json({ ok: false, error: 'confirm' }, 400, H);
      let curP2, nP2 = 0;
      do {
        const rrP2 = await kv(env).list({ prefix: 'vs:', cursor: curP2 });
        for (const kP2 of rrP2.keys) { await kv(env).delete(kP2.name); nP2++; }
        curP2 = rrP2.list_complete ? null : rrP2.cursor;
      } while (curP2);
      await audit(env, { t: Date.now(), action: 'visits_purge', count: nP2, via: via });
      return json({ ok: true, deleted: nP2 }, 200, H);
    }
    if (action === 'attempts') {
      const outA = [];
      let curA;
      do {
        const rrA = await kv(env).list({ prefix: 'at:', cursor: curA });
        for (const kA of rrA.keys) {
          const rawA = await kv(env).get(kA.name);
          if (!rawA) continue;
          try { const aA = JSON.parse(rawA); aA.key = kA.name; outA.push(aA); } catch (e) {}
        }
        curA = rrA.list_complete ? null : rrA.cursor;
      } while (curA);
      outA.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      return json({ ok: true, attempts: outA.slice(0, 2000), count: outA.length }, 200, H);
    }
    if (action === 'attempts/delete') {
      const keyA2 = String(body.key || '').trim();
      if (!keyA2 || keyA2.indexOf('at:') !== 0) return json({ ok: false, error: 'args' }, 400, H);
      await kv(env).delete(keyA2);
      await audit(env, { t: Date.now(), action: 'attempt_delete', key: keyA2, via: via });
      return json({ ok: true }, 200, H);
    }
    if (action === 'audit') {
      const out = [];
      let cursor;
      do {
        const r = await kv(env).list({ prefix: 'a:', cursor: cursor });
        for (const k of r.keys) {
          const raw = await kv(env).get(k.name);
          if (raw) { try { out.push(JSON.parse(raw)); } catch (e) {} }
        }
        cursor = r.list_complete ? null : r.cursor;
      } while (cursor);
      out.sort((a, b) => (b.t || 0) - (a.t || 0));
      return json({ ok: true, count: out.length, audit: out.slice(0, 100) }, 200, H);
    }
    if (action === 'request/delete') {
      const id = String(body.id || '');
      const raw = await kv(env).get('q:' + id);
      if (!raw) return json({ ok: false, error: 'notfound' }, 404, H);
      const qrec = JSON.parse(raw);
      if (qrec.tracking) await kv(env).delete('t:' + qrec.tracking);
      await kv(env).delete('q:' + id);
      return json({ ok: true }, 200, H);
    }
    if (action === 'request/reject') {
      const id = String(body.id || '');
      const raw = await kv(env).get('q:' + id);
      if (!raw) return json({ ok: false, error: 'notfound' }, 404, H);
      const qrec = JSON.parse(raw);
      qrec.status = 'rejected'; qrec.issuedAt = Date.now(); qrec.issuedBy = via;
      await kv(env).put('q:' + id, JSON.stringify(qrec));
      await audit(env, { t: qrec.issuedAt, action: 'reject', reqId: id, tracking: qrec.tracking, student: qrec.name, via: via });
      return json({ ok: true, request: qrec }, 200, H);
    }
    if (action === 'freeweek/set') {
      const curF = await freeCfg(env);
      const numOrDate = (v, dflt) => { if (v === undefined) return dflt; const n = Number(v); if (!isNaN(n) && n > 0) return n; const t = Date.parse(String(v)); return isNaN(t) ? dflt : t; };
      const nxF = {
        enabled: body.enabled === undefined ? curF.enabled : !!body.enabled,
        start: numOrDate(body.start, curF.start),
        end: numOrDate(body.end, curF.end),
        units: Array.isArray(body.units) ? body.units.map(String) : curF.units,
        exams: Array.isArray(body.exams) ? body.exams.map(Number) : curF.exams
      };
      await kv(env).put('cfg:freeweek', JSON.stringify(nxF));
      await audit(env, { t: Date.now(), action: 'freeweek_set', by: via, cfg: nxF });
      return json({ ok: true, config: nxF, state: freeState(nxF) }, 200, H);
    }
    if (action === 'freeweek/get') {
      const cF = await freeCfg(env);
      return json({ ok: true, config: cF, state: freeState(cF) }, 200, H);
    }
    return json({ ok: false, error: 'unknown_action' }, 404, H);
  }
  return json({ ok: false, error: 'notfound' }, 404, H);
}

export default {
  async scheduled(event, env, ctx) {
    try {
      if (!env.DB) return;
      const rows = await env.DB.prepare('SELECT k, v FROM kv').all();
      const data = (rows && rows.results) ? rows.results : [];
      const day = new Date().toISOString().slice(0, 10);
      await env.STUDENTS.put('bk:' + day, JSON.stringify({ day: day, rows: data.length, data: data }));
      await env.STUDENTS.put('bk:latest', JSON.stringify({ day: day, rows: data.length }));
      const list = await env.STUDENTS.list({ prefix: 'bk:20' });
      const cutoff = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
      for (const k of (list && list.keys) || []) {
        const d = k.name.replace('bk:', '');
        if (d < cutoff) await env.STUDENTS.delete(k.name);
      }
    } catch (e) {}
  },
  async fetch(request, env, ctx) {
    return handle(request, { STUDENTS: env.STUDENTS, DB: env.DB || null, SIGNING_KEY: env.SIGNING_KEY, ADMIN_KEY: env.ADMIN_KEY });
  }
};
