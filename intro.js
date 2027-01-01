/* بوابة المقدمة — فيديو التعريف أول ما التطبيق يفتح.
 * - بتظهر مرة واحدة لكل طالب (localStorage).
 * - زرار «تخطي» ظاهر من أول لحظة، ومهلة قصوى ٣ ثواني.
 * - ?nogate=1 في اللينك بيتخطى البوابة خالص (للتشخيص).
 * - لو الفيديو مش راضي يشتغل لأي سبب، البوابة بتتشال فورًا.
 */
(function () {
  var KEY = 'ta3lom:intro:v3';

  // تخطي البوابة بالكامل: ?nogate=1 أو #nogate=1
  try {
    if (/[?&]nogate=1/.test(location.search) || /[?&]nogate=1/.test(location.hash)) {
      document.documentElement.setAttribute('data-nogate', '1');
      return;
    }
  } catch (e) {}

  try { if (localStorage.getItem(KEY) === '1') return; } catch (e) {}

  var style = document.createElement('style');
  style.textContent = [
    '#introGate{position:fixed;inset:0;z-index:9999;background:#240B33;display:flex;',
    'align-items:center;justify-content:center;opacity:1;transition:opacity .35s ease}',
    '#introGate.out{opacity:0;pointer-events:none}',
    '#introGate video{width:100%;height:100%;object-fit:cover;background:#240B33}',
    '@media (min-aspect-ratio: 3/4){#introGate video{object-fit:contain}}',
    '#introSound{position:absolute;inset-inline-end:16px;bottom:calc(18px + env(safe-area-inset-bottom));',
    'width:46px;height:46px;border-radius:50%;border:2px solid rgba(226,190,110,.7);',
    'background:rgba(24,8,34,.6);color:#E7C77A;font-size:20px;line-height:1;display:flex;',
    'align-items:center;justify-content:center;cursor:pointer;z-index:2}',
    '#introSkip{position:absolute;top:calc(14px + env(safe-area-inset-top));inset-inline-start:14px;',
    'z-index:3;padding:9px 18px;border-radius:999px;border:2px solid rgba(226,190,110,.85);',
    'background:rgba(24,8,34,.78);color:#F0D9A8;font:700 15px/1 "Cairo","Segoe UI",sans-serif;',
    'cursor:pointer;letter-spacing:.2px}',
    '#introSkip:active{transform:scale(.97)}',
    '#introPlay{display:none;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;',
    'padding:16px 40px;border-radius:999px;border:0;background:linear-gradient(135deg,#C9A227,#E9C766);',
    'color:#160E02;font:900 20px/1 "Cairo","Segoe UI",sans-serif;box-shadow:0 10px 30px rgba(201,162,39,.45);cursor:pointer}',
    '#introPlay.show{display:block}',
    'body.intro-locked{overflow:hidden}'
  ].join('');
  document.head.appendChild(style);

  var gate = document.createElement('div');
  gate.id = 'introGate';
  gate.innerHTML = '<video id="introVideo" src="assets/intro-720.mp4" playsinline preload="auto" muted></video>' +
    '<button id="introSound" type="button" aria-label="تشغيل الصوت">🔇</button>' +
    '<button id="introSkip" type="button">تخطي ›</button>' +
    '<button id="introPlay" type="button">شغّل ›</button>';
  document.body.appendChild(gate);
  document.body.classList.add('intro-locked');

  var video = document.getElementById('introVideo');
  var soundBtn = document.getElementById('introSound');
  var skipBtn = document.getElementById('introSkip');
  var done = false;

  function finish() {
    if (done) return;
    done = true;
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
    gate.classList.add('out');
    document.body.classList.remove('intro-locked');
    setTimeout(function () { if (gate.parentNode) gate.parentNode.removeChild(gate); }, 400);
    try { window.dispatchEvent(new Event('ta3lom:opened')); } catch (e) {}
  }

  var playBtn = document.getElementById('introPlay');
  playBtn.addEventListener('click', function () {
    playBtn.classList.remove('show');
    var pp = video.play();
    if (pp && pp.catch) pp.catch(function () { playBtn.classList.add('show'); });
  });
  video.addEventListener('click', function () { if (video.paused) { playBtn.click(); } });
  setTimeout(function () { if (video.paused && !done) playBtn.classList.add('show'); }, 1500);

  skipBtn.addEventListener('click', finish);
  skipBtn.addEventListener('touchend', function (e) { e.preventDefault(); finish(); }, { passive: false });

  soundBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    video.muted = !video.muted;
    soundBtn.textContent = video.muted ? '🔇' : '🔊';
    if (!video.muted) video.play().catch(function () {});
  });

  video.addEventListener('playing', function () { playBtn.classList.remove('show'); });
  video.addEventListener('ended', finish);
  video.addEventListener('error', finish);
  video.addEventListener('stalled', function () { setTimeout(function () { if (video.readyState < 2) finish(); }, 800); });

  // مهلة أمان: لو الفيديو مااشتغلش خالص بعد ١٢ ثانية، البوابة تتشال (مش نقفل الطالب برّه المنصة)
  setTimeout(function () { if (!video.currentTime || video.currentTime < 0.3) finish(); }, 12000);

  var p = video.play();
  if (p && p.then) {
    p.then(function () {
      video.muted = false;
      soundBtn.textContent = '🔊';
      video.play().catch(function () {
        video.muted = true;
        soundBtn.textContent = '🔇';
      });
    }).catch(function () {
      video.muted = true;
      video.play().catch(finish);
    });
  }
})();
