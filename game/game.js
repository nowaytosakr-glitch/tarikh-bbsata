/* «تعال نلعب تاريخ» — نموذج جولة ٥ أسئلة (من سيربح المليون)
   الأسئلة كلها من بنك الأسئلة الموجود في المنصة (APP_DATA) — مفيش سؤال مؤلَّف.
   الصوت: معلّق (ملفات في game/vo) + موسيقى هادية (game/music/bed.mp3).
   ملاحظة: ملفات المعلّق بتتولد من أداة الصوت في النظام — لو مش موجودة، الكابشن بيظهر والنطق بيتخطى. */
(function () {
  'use strict';

  var QUESTIONS = 5;
  var LADDER = ['100', '200', '500', '1000', '2000'];
  var TITLES = [
    { min: 0, t: 'مبتدئ' },
    { min: 3, t: 'مؤرخ' },
    { min: 5, t: 'خبير تاريخ' }
  ];

  var G = null;   /* حالة الجولة */
  var root = null;
  var music = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function pickQuestions() {
    var D = window.APP_DATA || {};
    var pool = [];
    var g2 = (D.g2 && D.g2.exams) || [];
    var g1 = (D.g1 && D.g1.exams) || [];
    g2.concat(g1).forEach(function (box) {
      (box.mcq || []).forEach(function (q) {
        if (q && q.options && q.options.length === 4 && q.correct != null && (q.text || '').length > 25) {
          pool.push({ text: q.text, options: q.options.slice(0, 4), correct: q.correct, src: q.page || q.p || '', quote: q.quote || '' });
        }
      });
    });
    var out = [];
    var step = Math.max(1, Math.floor(pool.length / QUESTIONS));
    for (var i = 0; i < QUESTIONS && i * step < pool.length; i++) out.push(pool[i * step]);
    return out;
  }

  function lockOpts(ms) {
    if (!root) return;
    var btns = root.querySelectorAll('.gm-opt');
    Array.prototype.forEach.call(btns, function (b) { b.disabled = true; b.classList.add('gm-wait'); });
    clearTimeout(window.__gmUnlock);
    window.__gmUnlock = setTimeout(function () {
      if (!root) return;
      if (G && G.picked != null) return;
      var bs = root.querySelectorAll('.gm-opt:not(.gone)');
      Array.prototype.forEach.call(bs, function (b) { b.disabled = false; b.classList.remove('gm-wait'); });
    }, ms);
  }
  function narrator(line, file) {
    var cap = root.querySelector('#gmCap');
    if (cap) cap.textContent = line;
    var a = root.querySelector('#gmVo');
    var dur = 2500;
    if (a && file) {
      a.pause();
      a.src = 'game/vo/' + file;
      a.onloadedmetadata = function () { if (a.duration && isFinite(a.duration)) dur = Math.round(a.duration * 1000) + 250; };
      a.play().catch(function () {});
    }
  }

  function startMusic() {
    if (music) { music.play().catch(function () {}); return; }
    music = new Audio('game/music/bed.mp3');
    music.loop = true;
    music.volume = 0.35;
    music.play().catch(function () {});
  }

  function start(grade) {
    G = { qs: pickQuestions(), i: 0, picked: null, score: 0, used: { half: false, audience: false, ask: false }, done: false, grade: grade || 'g2', half: [] };
    startMusic();
    render();
    narrator('السؤال الأول... يلا بينا!', 'q1.mp3');
  }

  function render() {
    if (!root) return;
    if (G.done) return renderEnd();
    var q = G.qs[G.i];
    var answered = G.picked != null;
    var opts = q.options.map(function (o, oi) {
      var cls = 'gm-opt';
      if (G.half.indexOf(oi) >= 0) cls += ' gone';
      if (answered) {
        if (oi === q.correct) cls += ' right';
        else if (oi === G.picked) cls += ' wrong';
      }
      return '<button class="' + cls + '" data-gm="pick" data-i="' + oi + '"' + (answered ? ' disabled' : '') + '>' +
        '<span class="gm-l">' + 'أبجد'[oi] + '</span><span>' + esc(o) + '</span></button>';
    }).join('');

    root.innerHTML =
      '<div class="gm-top">' +
        '<button class="gm-x" data-gm="exit" aria-label="خروج">✕</button>' +
        '<div class="gm-ladder">' + LADDER.map(function (v, i) {
          return '<span class="' + (i === G.i ? 'on' : (i < G.i ? 'past' : '')) + '">' + v + '</span>';
        }).join('') + '</div>' +
        '<div class="gm-score">' + G.score + ' نقطة</div>' +
      '</div>' +
      '<div class="gm-card">' +
        '<div class="gm-qn">سؤال ' + (G.i + 1) + ' من ' + G.qs.length + '</div>' +
        '<div class="gm-q">' + esc(q.text) + '</div>' +
        '<div class="gm-opts">' + opts + '</div>' +
      '</div>' +
      '<div class="gm-help">' +
        '<button data-gm="half"' + (G.used.half || answered ? ' disabled' : '') + '>حذف إجابتين</button>' +
        '<button data-gm="audience"' + (G.used.audience || answered ? ' disabled' : '') + '>تواصل مع الجمهور</button>' +
        '<button data-gm="ask"' + (G.used.ask || answered ? ' disabled' : '') + '>سؤال مستر عمرو</button>' +
      '</div>' +
      '<div class="gm-aud" id="gmAud"></div>' +
      '<div class="gm-narr"><span class="gm-ava">◉</span><span id="gmCap">' + (answered ? (G.picked === q.correct ? 'إجابة صحيحة! 👏' : 'الإجابة الصح هي اللي بالأخضر.') : 'اختار إجابتك...') + '</span></div>' +
      (answered ? '<button class="gm-next" data-gm="next">' + (G.i === G.qs.length - 1 ? 'شوف نتيجتك' : 'السؤال اللي بعده') + '</button>' : '') +
      '<audio id="gmVo" preload="none" hidden></audio>';
  }

  function renderEnd() {
    var title = TITLES.slice().reverse().filter(function (x) { return G.score >= x.min; })[0].t;
    var head = G.score >= 4 ? 'مبروك يا بطل!' : (G.score === 3 ? 'كويس، لسه فيه أحسن' : 'محاولة كويسة، جرّب تاني');
    try {
      var pts = parseInt(localStorage.getItem('ta3lom:game:points') || '0', 10) || 0;
      localStorage.setItem('ta3lom:game:points', String(pts + G.score * 100));
    } catch (e) {}
    root.innerHTML =
      '<div class="gm-end">' +
        '<div class="gm-medal"><svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">' +
          '<circle cx="32" cy="26" r="17" fill="none" stroke="#E2BE6E" stroke-width="3"/>' +
          '<path d="M32 14l4 8 9 1-6.5 6 1.6 9L32 34l-8.1 4 1.6-9L19 23l9-1z" fill="#E2BE6E"/>' +
          '<path d="M24 41l-6 17 14-7 14 7-6-17" fill="none" stroke="#7B5CD6" stroke-width="3" stroke-linejoin="round"/>' +
          '</svg></div>' +
        '<h2>' + esc(head) + '</h2>' +
        '<p class="gm-title">لقبك: <b>' + esc(title) + '</b></p>' +
        '<p class="gm-pts">' + G.score + ' من ' + G.qs.length + ' صح</p>' +
        '<button class="gm-next" data-gm="again">العب تاني</button>' +
        '<button class="gm-x2" data-gm="exit">قفل</button>' +
      '</div>';
  }

  function mount() {
    if (document.getElementById('gmRoot')) return;
    root = document.createElement('div');
    root.id = 'gmRoot';
    root.className = 'gm-root';
    document.body.appendChild(root);
    document.body.classList.add('gm-open');
    start(localStorage.getItem('ta3lom:grade') || 'g2');
  }

  function unmount() {
    if (music) { try { music.pause(); } catch (e) {} music = null; }
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
    document.body.classList.remove('gm-open');
  }

  /* أول لمسة على الشاشة: نشغّل الموسيقى (المتصفحات بتمنع الصوت قبل تفاعل) */
  function unlockAudio() {
    if (music) { music.play().catch(function () {}); }
    var a = root && root.querySelector('#gmVo');
    if (a && a.getAttribute('src') && a.paused) { a.play().catch(function () {}); }
  }
  document.addEventListener('touchstart', unlockAudio, { once: true });
  document.addEventListener('click', unlockAudio, { once: true });

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-gm]');
    if (!b || !root) return;
    var act = b.getAttribute('data-gm');
    var q = G && G.qs[G.i];
    if (act === 'exit') { if (location.hash.indexOf('#/game') === 0) location.hash = '#/'; else unmount(); return; }
    if (act === 'again') { start(G.grade); return; }
    if (act === 'pick' && q && G.picked == null) {
      var i = parseInt(b.getAttribute('data-i'), 10);
      if (G.half.indexOf(i) >= 0) return;
      G.picked = i;
      if (i === q.correct) G.score++;
      render();
      narrator(G.picked === q.correct ? 'إجابة صحيحة!' : 'للأسف، الإجابة الصح بالأخضر.', G.picked === q.correct ? 'right.mp3' : 'wrong.mp3');
      return;
    }
    if (act === 'next' && G) {
      if (G.i === G.qs.length - 1) { G.done = true; render(); return; }
      G.i++; G.picked = null; G.half = [];
      render();
      narrator('السؤال ' + ['الأول', 'التاني', 'التالت', 'الرابع', 'الخامس'][G.i] + '...', 'q' + (G.i + 1) + '.mp3');
      return;
    }
    if (act === 'half' && q) {
      G.used.half = true;
      var wrong = [0, 1, 2, 3].filter(function (x) { return x !== q.correct; });
      G.half = wrong.slice(0, 2);
      render();
      narrator('حذفنا إجابتين... خليك مركز.', 'half.mp3');
      return;
    }
    if (act === 'audience' && q) {
      G.used.audience = true;
      var others = [0, 1, 2, 3].filter(function (x) { return x !== q.correct; });
      var base = [0, 0, 0, 0];
      base[q.correct] = 55;
      base[others[0]] = 25; base[others[1]] = 15; base[others[2]] = 5;  /* المجموع ١٠٠ */
      var box = root.querySelector('#gmAud');
      if (box) box.innerHTML = '<b>الجمهور بيقول:</b>' + base.map(function (v, i) {
        return '<span><i style="width:' + v + '%"></i>' + 'أبجد'[i] + ' ' + v + '%</span>';
      }).join('');
      narrator('الجمهور شايف إن الإجابة...', 'audience.mp3');
      return;
    }
    if (act === 'ask' && q) {
      G.used.ask = true;
      var hint = q.quote ? String(q.quote).slice(0, 140) : 'راجع الدرس تاني، الإجابة في الكتاب.';
      var box2 = root.querySelector('#gmAud');
      if (box2) box2.innerHTML = '<b>مستر عمرو بيقول:</b> «' + esc(hint) + '»';
      narrator('مستر عمرو بيقولك...', 'ask.mp3');
      return;
    }
  });

  function sync() {
    var on = location.hash.indexOf('#/game') === 0;
    if (on) mount(); else unmount();
  }
  window.addEventListener('hashchange', sync);
  window.addEventListener('load', sync);
  sync();
})();
