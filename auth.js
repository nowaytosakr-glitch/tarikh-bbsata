/* بوابة الطالب — التحقق على السيرفر (Cloudflare Worker)، مفيش باسوردات جوّه الصفحة. */
(function () {
  var API = 'https://tarikh-auth.nowaytosakr.workers.dev';
  var API2 = 'https://tarikh-auth.pages.dev';
  // جرّب الأساسي، ولو الشبكة فشلت (مش رفض كود) جرّب الاحتياطي
  function apiFetch(path, opts) {
    return fetch(API + path, opts).catch(function () { return fetch(API2 + path, opts); });
  }
  var KEY = 'ta3lom:student:v1';
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function css() {
    var st = document.createElement('style');
    st.textContent = [
      '#authGate{position:fixed;inset:0;z-index:10000;background:linear-gradient(160deg,#3B1350,#240B33 70%);',
      'display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;',
      'font-family:"Cairo","Segoe UI",sans-serif;direction:rtl;color:#fff}',
      '#authGate .glogo{width:74px;height:74px;border-radius:18px;background:#fff;display:flex;align-items:center;',
      'justify-content:center;margin-bottom:18px;box-shadow:0 8px 24px rgba(0,0,0,.35)}',
      '#authGate .glogo img{width:58px;height:58px;object-fit:contain}',
      '#authGate h1{font-size:22px;margin:0 0 6px;font-weight:800}',
      '#authGate p{font-size:14px;color:#E7C77A;margin:0 0 22px;line-height:1.7}',
      '#authGate .box{width:100%;max-width:360px;background:rgba(255,255,255,.07);border:1px solid rgba(226,190,110,.35);',
      'border-radius:16px;padding:18px}',
      '#authGate input{width:100%;box-sizing:border-box;padding:14px 16px;border-radius:12px;border:1px solid rgba(226,190,110,.45);',
      'background:rgba(0,0,0,.25);color:#fff;font:700 18px/1 "Cairo",sans-serif;text-align:center;letter-spacing:2px;direction:ltr}',
      '#authGate button{width:100%;margin-top:12px;padding:14px;border:0;border-radius:12px;background:#B8862B;color:#2a1140;',
      'font:800 16px/1 "Cairo",sans-serif;cursor:pointer}',
      '#authGate button:disabled{opacity:.6}',
      '#authGate .err{color:#ffb4b4;font-size:13px;margin-top:10px;min-height:18px}',
      '#authGate .foot{margin-top:20px;font-size:12px;color:rgba(255,255,255,.55)}',
      '#authGate .owner{margin-top:16px;font-size:12.5px;color:rgba(255,255,255,.6)}',
      '#authGate .owner a{color:#E7C77A;text-decoration:underline;cursor:pointer}',
      '#authGate .obox{display:none;width:100%;max-width:360px;margin-top:12px;background:rgba(255,255,255,.07);',
      'border:1px solid rgba(226,190,110,.35);border-radius:16px;padding:14px}',
      '#authGate .obox.on{display:block}',
      '#authGate .obox input{letter-spacing:0;direction:ltr;font-size:15px}',
      'html.auth-locked body{overflow:hidden}'
    ].join('');
    document.head.appendChild(st);
  }
  function lockApp(on) {
    var app = document.querySelector('.app');
    if (app) app.style.display = on ? 'none' : '';
    var tb = document.getElementById('tabbar');
    if (tb) tb.style.display = on ? 'none' : '';
    document.documentElement.classList.toggle('auth-locked', on);
  }
  function showName(name) {
    try { var sub = document.querySelector('.brand-sub'); if (sub && name) sub.textContent = name; } catch (e) {}
  }
  function gate(msg) {
    lockApp(true); css();
    var old = document.getElementById('authGate');
    if (old) old.parentNode.removeChild(old);
    var g = document.createElement('div');
    g.id = 'authGate';
    g.innerHTML = '<div class="glogo"><img src="assets/icon-192.png" alt=""></div>' +
      '<h1>تعلم التاريخ الوطني ببساطة</h1>' +
      '<p>اكتب كود الدخول اللي بعتهولك أ/ عمرو أحمد صقر</p>' +
      '<div class="box"><input id="authCode" type="text" inputmode="text" autocomplete="one-time-code" placeholder="XXXX-XXXX" maxlength="12">' +
      '<button id="authGo" type="button">دخول</button><div class="err" id="authErr"></div></div>' +
      '<div class="obox" id="ownerBox"><input id="ownerKey" type="password" placeholder="مفتاح الإدارة" style="letter-spacing:0">' +
      '<button id="ownerGo" type="button">دخول المالك</button><div class="err" id="ownerErr"></div></div>' +
      '<div class="owner"><a id="ownerLink" role="button" tabindex="0">أنا المالك</a></div>' +
      '<div class="foot">واتساب: 01200964098</div>';
    document.body.appendChild(g);
    var input = g.querySelector('#authCode'), btn = g.querySelector('#authGo'), err = g.querySelector('#authErr');
    if (msg) err.textContent = msg;
    input.focus();
    function go() {
      var code = (input.value || '').trim().toUpperCase();
      if (!code) { err.textContent = 'اكتب الكود الأول'; return; }
      btn.disabled = true; err.textContent = 'بيتحقق…';
      apiFetch('/login', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ code: code }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d && d.ok) { save({ token: d.token, name: d.name, at: Date.now() }); location.reload(); }
          else { btn.disabled = false; err.textContent = d && d.error === 'revoked' ? 'الكود ده متوقف — كلّم أ/ عمرو' : 'الكود مش صحيح، راجعه واكتبه تاني'; }
        })
        .catch(function () { btn.disabled = false; err.textContent = 'مش قادر أوصل للسيرفر — جرّب تاني'; });
    }
    btn.addEventListener('click', go);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });

    var oLink = g.querySelector('#ownerLink'), oBox = g.querySelector('#ownerBox');
    var oKey = g.querySelector('#ownerKey'), oGo = g.querySelector('#ownerGo'), oErr = g.querySelector('#ownerErr');
    oLink.addEventListener('click', function (e) { e.preventDefault(); oBox.classList.toggle('on'); if (oBox.classList.contains('on')) oKey.focus(); });
    function ownerGo() {
      var k = (oKey.value || '').trim();
      if (!k) { oErr.textContent = 'اكتب مفتاح الإدارة'; return; }
      oGo.disabled = true; oErr.textContent = 'بيتحقق…';
      apiFetch('/owner', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ key: k }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d && d.ok) { save({ token: d.token, name: 'المالك', owner: true, at: Date.now() }); location.reload(); }
          else { oGo.disabled = false; oErr.textContent = 'المفتاح مش صح'; }
        })
        .catch(function () { oGo.disabled = false; oErr.textContent = 'مش قادر أوصل للسيرفر — جرّب تاني'; });
    }
    oGo.addEventListener('click', ownerGo);
    oKey.addEventListener('keydown', function (e) { if (e.key === 'Enter') ownerGo(); });
  }
  var s = read();
  if (!s || !s.token) { gate(); return; }
  lockApp(false);
  if (!s.owner) showName(s.name);
  apiFetch('/verify?t=' + encodeURIComponent(s.token))
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || !d.ok) { clear(); gate(s.owner ? 'مفتاح الإدارة اتغير — ادخل تاني' : 'الكود بتاعك اتوقف — كلّم أ/ عمرو أحمد صقر'); }
      else if (!d.owner) { showName(d.name); }
    })
    .catch(function () {});
})();
