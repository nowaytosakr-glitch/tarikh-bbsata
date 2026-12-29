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
      'display:block;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:26px 20px 44px;text-align:center;',
      'font-family:"Cairo","Segoe UI",sans-serif;direction:rtl;color:#fff}',
      '#authGate .glogo{width:74px;height:74px;border-radius:18px;background:#fff;display:flex;align-items:center;',
      'justify-content:center;margin:0 auto 18px;box-shadow:0 8px 24px rgba(0,0,0,.35)}',
      '#authGate .glogo img{width:58px;height:58px;object-fit:contain}',
      '#authGate h1{font-size:22px;margin:0 0 6px;font-weight:800}',
      '#authGate p{font-size:14px;color:#E7C77A;margin:0 0 22px;line-height:1.7}',
      '#authGate .box{width:100%;max-width:360px;margin:0 auto;background:rgba(255,255,255,.07);border:1px solid rgba(226,190,110,.35);',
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
      '#authGate .obox{display:none;width:100%;max-width:360px;margin:12px auto 0;background:rgba(255,255,255,.07);',
      'border:1px solid rgba(226,190,110,.35);border-radius:16px;padding:14px}',
      '#authGate .obox.on{display:block}',
      '#authGate .obox input{letter-spacing:0;direction:ltr;font-size:15px}',
      '#authGate .req{margin-top:14px;font-size:13px}',
      '#authGate .req a{color:#E7C77A;text-decoration:underline;cursor:pointer}',
      '#authGate .reqbox{display:none;width:100%;max-width:380px;margin:10px auto 0;background:rgba(255,255,255,.07);border:1px solid rgba(226,190,110,.35);border-radius:16px;padding:14px;text-align:right}',
      '#authGate .reqbox.on{display:block}',
      '#authGate .reqbox h3{font-size:14px;margin:0 0 4px;color:#fff}',
      '#authGate .reqbox p.h{margin:0 0 10px;font-size:12px;color:rgba(255,255,255,.65);line-height:1.7}',
      '#authGate .reqbox label{display:block;font-size:12px;margin:8px 0 4px;color:#E7C77A}',
      '#authGate .reqbox input,#authGate .reqbox select,#authGate .reqbox textarea{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(226,190,110,.45);background:rgba(0,0,0,.25);color:#fff;font:600 14px/1.4 "Cairo",sans-serif;letter-spacing:0;direction:rtl;text-align:right}',
      '#authGate .reqbox textarea{min-height:56px;resize:vertical}',
      '#authGate .reqbox button{width:100%;margin-top:10px;padding:12px;border:0;border-radius:10px;background:#B8862B;color:#2a1140;font:800 14px/1 "Cairo",sans-serif;cursor:pointer}',
      '#authGate .reqbox .err{color:#ffb4b4;font-size:12.5px;margin-top:8px;min-height:16px}',
      '#authGate .reqbox .ok{color:#B8E6C1;font-size:13px;margin-top:8px;line-height:1.9}',
      '#authGate .reqbox .ok b{color:#fff}',
      '#authGate .reqbox .sep{border-top:1px dashed rgba(226,190,110,.3);margin:14px 0 4px;padding-top:10px}',
      '#authGate .reqbox .tiny{font-size:11.5px;color:rgba(255,255,255,.6);margin-top:6px;line-height:1.7}',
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
  function showName(name) {    try { var sub = document.querySelector('.brand-sub'); if (sub && name) sub.textContent = name; } catch (e) {}
  }
  function notify() { try { window.dispatchEvent(new Event('ta3lom:auth')); } catch (e) {} }
  function gate(msg) {
    lockApp(true); css();
    var old = document.getElementById('authGate');
    if (old) old.parentNode.removeChild(old);
    var g = document.createElement('div');
    g.id = 'authGate';
    g.innerHTML = '<div class="glogo"><img src="assets/icon-192.png" alt="شعار المنصة" width="58" height="58" loading="eager" decoding="sync"></div>' +
      '<h1>تعلم التاريخ الوطني ببساطة</h1>' +
      '<p>اكتب كود الدخول اللي بعتهولك أ/ عمرو أحمد صقر</p>' +
      '<div class="box"><input id="authCode" type="text" inputmode="text" autocomplete="one-time-code" placeholder="XXXX-XXXX" maxlength="12">' +
      '<button id="authGo" type="button">دخول</button><div class="err" id="authErr"></div></div>' +
      '<div class="obox" id="ownerBox"><input id="ownerKey" type="password" placeholder="مفتاح الإدارة" style="letter-spacing:0">' +
      '<button id="ownerGo" type="button">دخول المالك</button><div class="err" id="ownerErr"></div></div>' +
      '<div class="req"><a id="reqLink" role="button" tabindex="0">مش معاك كود؟ اطلب كود من أ/ عمرو</a></div>' +
      '<div class="reqbox" id="reqBox">' +
        '<h3>طلب كود دخول</h3>' +
        '<p class="h">اكتب بياناتك، والطلب بيوصل لأ/ عمرو وهو اللي يصدر الكود ويرد عليك.</p>' +
        '<label for="rqName">اسمك</label><input id="rqName" type="text" placeholder="الاسم بالكامل">' +
        '<label for="rqPhone">رقم الموبايل</label><input id="rqPhone" type="tel" inputmode="numeric" placeholder="01xxxxxxxxx">' +
        '<label for="rqGrade">الصف / المجموعة</label><select id="rqGrade">' +
          '<option>أولى ثانوي</option><option>تانية ثانوي</option><option>ثالثة ثانوي</option><option>أخرى</option>' +
        '</select>' +
        '<label for="rqGName">اسم ولي الأمر (اختياري)</label><input id="rqGName" type="text" placeholder="اسم ولي الأمر">' +
        '<label for="rqGPhone">رقم ولي الأمر (اختياري)</label><input id="rqGPhone" type="tel" inputmode="numeric" placeholder="01xxxxxxxxx">' +
        '<label for="rqMsg">رسالة (اختياري)</label><textarea id="rqMsg" placeholder="لو عندك استفسار اكتبه"></textarea>' +
        '<button id="rqGo" type="button">ابعت الطلب</button>' +
        '<div class="err" id="rqErr"></div><div class="ok" id="rqDone"></div>' +
        '<div class="sep"><h3>عندك طلب قديم؟</h3>' +
          '<label for="stTrack">رقم الطلب</label><input id="stTrack" type="text" inputmode="numeric" placeholder="مثال: 482913">' +
          '<label for="stPhone">رقم الموبايل اللي كتبته</label><input id="stPhone" type="tel" inputmode="numeric" placeholder="01xxxxxxxxx">' +
          '<button id="stGo" type="button">شوف حالة الطلب</button>' +
          '<div class="err" id="stErr"></div><div class="ok" id="stRes"></div>' +
        '</div>' +
        '<div class="tiny">الطلب بيتحفظ على سيرفر التطبيق، ومحدش يقدر يشوف طلبات غيره.</div>' +
      '</div>' +
      '<div class="owner"><a id="ownerLink" role="button" tabindex="0">أنا المالك</a></div>' +
      '<div class="foot">واتساب: 01200964098</div>';
    document.body.appendChild(g);
    /* --- دخول مجاني لمدة أسبوع (بيظهر بس لما النافذة تكون مفتوحة) --- */
    apiFetch('/free/config').then(function (r) { return r.json(); }).then(function (c) {
      if (!c || !c.active) return;
      var untilTxt = '';
      try { untilTxt = new Date(c.end).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); } catch (e) {}
      var box = document.createElement('div');
      box.className = 'obox on';
      box.innerHTML = '<div style="font-size:13px;color:#E7C77A;margin-bottom:8px">الأسبوع المجاني شغال' + (untilTxt ? ' لحد ' + untilTxt : '') + '</div>' +
        '<input id="frName" placeholder="اسمك بالكامل">' +
        '<input id="frPhone" placeholder="رقم الموبايل" inputmode="numeric" style="margin-top:8px">' +
        '<select id="frGrade" style="width:100%;margin-top:8px;padding:10px 12px;border-radius:10px;background:rgba(0,0,0,.25);color:#fff;border:1px solid rgba(226,190,110,.45);font:600 14px/1.4 Cairo,sans-serif">' +
          '<option>تانية ثانوي</option><option>أولى ثانوي</option><option>ثالثة ثانوي</option><option>أخرى</option></select>' +
        '<button id="frGo" type="button">دخول مجاني لمدة أسبوع</button><div class="err" id="frErr"></div>';
      var own = g.querySelector('.owner');
      if (own && own.parentNode) own.parentNode.insertBefore(box, own); else g.appendChild(box);
      var frGo = box.querySelector('#frGo'), frErr = box.querySelector('#frErr');
      frGo.addEventListener('click', function () {
        var nm = (box.querySelector('#frName').value || '').trim();
        var ph = digits(box.querySelector('#frPhone').value);
        var gr = box.querySelector('#frGrade').value;
        frErr.textContent = '';
        if (nm.length < 3) { frErr.textContent = 'اكتب اسمك بالكامل'; return; }
        if (ph.length < 10) { frErr.textContent = 'اكتب رقم موبايل صحيح'; return; }
        frGo.disabled = true; frErr.textContent = 'بيدخل…';
        apiFetch('/free/join', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ name: nm, phone: ph, grade: gr }) })
          .then(function (r) { return r.json(); })
          .then(function (dd) {
            if (dd && dd.ok) {
              try { localStorage.setItem('ta3lom:free:v1', JSON.stringify({ units: dd.units, exams: dd.exams, until: dd.until })); } catch (e) {}
              save({ token: dd.token, name: dd.name, free: true, units: dd.units, exams: dd.exams, until: dd.until, at: Date.now() });
              location.reload();
            } else {
              frGo.disabled = false;
              frErr.textContent = dd && dd.error === 'closed' ? 'الأسبوع المجاني وقف — اطلب كود من أ/ عمرو' : 'مش قادر أدخلك — راجع البيانات وجرب تاني';
            }
          })
          .catch(function () { frGo.disabled = false; frErr.textContent = 'مش قادر أوصل للسيرفر — جرّب تاني'; });
      });
    }).catch(function () {});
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
          if (d && d.ok) { save({ token: d.token, name: d.name, plan: d.plan || 'all', unit: d.unit || '', at: Date.now() }); location.reload(); }
          else { btn.disabled = false; err.textContent = d && d.error === 'revoked' ? 'الكود ده متوقف — كلّم أ/ عمرو' : 'الكود مش صحيح، راجعه واكتبه تاني'; }
        })
        .catch(function () { btn.disabled = false; err.textContent = 'مش قادر أوصل للسيرفر — جرّب تاني'; });
    }
    btn.addEventListener('click', go);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });

    var rqLink = g.querySelector('#reqLink'), rqBox = g.querySelector('#reqBox');
    rqLink.addEventListener('click', function (e) {
      e.preventDefault(); rqBox.classList.toggle('on');
      if (rqBox.classList.contains('on')) setTimeout(function () { try { rqBox.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { rqBox.scrollIntoView(); } }, 60);
    });
    function digits(v) { return String(v || '').replace(/[^0-9]/g, ''); }
    var rqGo = g.querySelector('#rqGo'), rqErr = g.querySelector('#rqErr'), rqDone = g.querySelector('#rqDone');
    rqGo.addEventListener('click', function () {
      var name = (g.querySelector('#rqName').value || '').trim();
      var phone = digits(g.querySelector('#rqPhone').value);
      var grade = g.querySelector('#rqGrade').value;
      var message = (g.querySelector('#rqMsg').value || '').trim();
      var gName = (g.querySelector('#rqGName').value || '').trim();
      var gPhone = digits(g.querySelector('#rqGPhone').value);
      rqErr.textContent = ''; rqDone.innerHTML = '';
      if (name.length < 3) { rqErr.textContent = 'اكتب اسمك بالكامل'; return; }
      if (phone.length < 10) { rqErr.textContent = 'اكتب رقم موبايل صحيح'; return; }
      rqGo.disabled = true; rqErr.textContent = 'بيبعت…';
      apiFetch('/request/create', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ name: name, phone: phone, grade: grade, message: message, guardianName: gName, guardianPhone: gPhone }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          rqGo.disabled = false; rqErr.textContent = '';
          if (d && d.ok) {
            rqDone.innerHTML = (d.existing
              ? 'عندك طلب مسجل بالفعل النهاردة.<br>رقم طلبك: <b>' + d.tracking + '</b><br>مش محتاج تبعت طلب تاني — تابع حالته من تحت بنفس رقم الموبايل.'
              : 'طلبك وصل لأ/ عمرو.<br>رقم طلبك: <b>' + d.tracking + '</b><br>احفظ الرقم ده، وتقدر تشوف حالة الطلب من تحت بنفس رقم الموبايل.');
            g.querySelector('#stTrack').value = d.tracking;
            g.querySelector('#stPhone').value = phone;
          } else if (d && d.error === 'too_many') {
            rqErr.textContent = 'في طلبات كتير من الشبكة دي — استنى شوية وجرب تاني.';
          } else { rqErr.textContent = 'مش قادر أبعت الطلب — راجع البيانات وجرب تاني.'; }
        })
        .catch(function () { rqGo.disabled = false; rqErr.textContent = 'مش قادر أوصل للسيرفر — جرّب تاني.'; });
    });
    var stGo = g.querySelector('#stGo'), stErr = g.querySelector('#stErr'), stRes = g.querySelector('#stRes');
    stGo.addEventListener('click', function () {
      var tr = digits(g.querySelector('#stTrack').value), ph = digits(g.querySelector('#stPhone').value);
      stErr.textContent = ''; stRes.innerHTML = '';
      if (tr.length < 4) { stErr.textContent = 'اكتب رقم الطلب'; return; }
      if (ph.length < 10) { stErr.textContent = 'اكتب رقم الموبايل'; return; }
      stGo.disabled = true; stErr.textContent = 'بيدور…';
      apiFetch('/request/status', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ tracking: tr, phone: ph }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          stGo.disabled = false; stErr.textContent = '';
          if (d && d.ok) {
            if (d.status === 'issued') stRes.innerHTML = 'تم إصدار كودك: <b>' + d.code + '</b><br>اكتبه فوق في خانة الكود وادخل.';
            else if (d.status === 'rejected') stRes.innerHTML = 'الطلب اتقفل — كلم أ/ عمرو على واتساب 01200964098.';
            else stRes.innerHTML = 'طلبك لسه عند أ/ عمرو ومحدش رد عليه لسه. جرب تاني بعد شوية.';
          } else { stErr.textContent = 'مفيش طلب بالرقم ده — راجع رقم الطلب والموبايل.'; }
        })
        .catch(function () { stGo.disabled = false; stErr.textContent = 'مش قادر أوصل للسيرفر — جرّب تاني.'; });
    });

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
  /* نقطة دخول للبرنامج: التصفح مفتوح بلا كود، والبوابة بتتفتح عند الطلب (الامتحانات/النتايج) */
  window.TA3LOM_AUTH = {
    open: function (msg, mode) {
      gate(msg);
      if (mode === 'request') {
        setTimeout(function () {
          var l = document.querySelector('#reqLink');
          if (l) l.click();
        }, 80);
      }
    },
    hasToken: function () { var s = read(); return !!(s && s.token); }
  };
  var s = read();
  if (s && s.token && s.free && s.until) {
    try { localStorage.setItem('ta3lom:free:v1', JSON.stringify({ units: s.units || [], exams: s.exams || [], until: s.until })); } catch (e) {}
  } else if (s && s.token && !s.free) {
    try { localStorage.removeItem('ta3lom:free:v1'); } catch (e) {}
    /* النوع بيتخزن من الدخول فورًا، والتحقق بعد كده بيأكده — كده القفل بيشتغل حتى لو الشبكة اتأخرت */
    try { localStorage.setItem('ta3lom:plan:v1', JSON.stringify({ plan: s.plan || 'all', unit: s.unit || '' })); } catch (e) {}
  }
  if (!s || !s.token) { lockApp(false); notify(); return; }
  lockApp(false);
  if (!s.owner) showName(s.name);
  apiFetch('/verify?t=' + encodeURIComponent(s.token))
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || !d.ok) {
        try { localStorage.removeItem('ta3lom:free:v1'); } catch (e) {}
        try { localStorage.removeItem('ta3lom:plan:v1'); } catch (e) {}
        clear();
        gate(d && d.error === 'free_ended' ? 'الأسبوع المجاني خلص — اطلب كود من أ/ عمرو' : (s.owner ? 'مفتاح الإدارة اتغير — ادخل تاني' : 'الكود بتاعك اتوقف — كلّم أ/ عمرو أحمد صقر'));
      } else if (d.owner) {
        try { localStorage.removeItem('ta3lom:free:v1'); } catch (e) {}
        try { localStorage.removeItem('ta3lom:plan:v1'); } catch (e) {}
      } else if (d.free) {
        try { localStorage.setItem('ta3lom:free:v1', JSON.stringify({ units: d.units, exams: d.exams, until: d.until })); } catch (e) {}
        try { localStorage.removeItem('ta3lom:plan:v1'); } catch (e) {}
        showName(d.name);
      } else {
        try { localStorage.removeItem('ta3lom:free:v1'); } catch (e) {}
        try { localStorage.setItem('ta3lom:plan:v1', JSON.stringify({ plan: d.plan || 'all', unit: d.unit || '' })); } catch (e) {}
        showName(d.name);
      }
      notify();
    })
    .catch(function () {});
})();
