/* طبقة الربط بقاعدة البيانات (Supabase) — اختيارية بالكامل.
 *
 * القاعدة: مفيش أي دالة هنا ترمي exception أو تعطّل الصفحة.
 *   - لو القاعدة مش مربوطة: كل دالة بترجع { ok:false, error:'db_disabled' } فورًا.
 *   - لو مربوطة وفيه مشكلة شبكة/صلاحيات: بترجع { ok:false, error:'...' } بعد مهلة قصيرة.
 *   - النداء بيحصل من app.js، وهو اللي بيقرر يرجع للطريقة القديمة لو النتيجة مش ok.
 *
 * كل الطلبات بتروح على /rest/v1/rpc/<اسم الدالة> — مفيش قراءة مباشرة للجداول.
 */
(function () {
  var CFG = window.DB_CONFIG || {};
  var TIMEOUT = CFG.timeoutMs || 8000;

  function conf() {
    return window.DB_CONFIG || {};
  }

  function enabled() {
    var c = conf();
    return !!(c.enabled && c.url && c.anonKey);
  }

  function base() {
    var c = conf();
    return String(c.url || '').replace(/\/+$/, '');
  }

  function call(fn, args) {
    if (!enabled()) return Promise.resolve({ ok: false, error: 'db_disabled' });
    var c = conf();
    var url = base() + '/rest/v1/rpc/' + fn;
    var ctrl = null;
    var opts = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': c.anonKey,
        'Authorization': 'Bearer ' + c.anonKey,
        'Accept': 'application/json'
      },
      body: JSON.stringify(args || {})
    };
    try {
      if (window.AbortController) {
        ctrl = new AbortController();
        opts.signal = ctrl.signal;
        setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, TIMEOUT);
      }
    } catch (e) {}

    return fetch(url, opts)
      .then(function (r) {
        return r.text().then(function (t) {
          var data = null;
          try { data = t ? JSON.parse(t) : null; } catch (e) { data = null; }
          if (!r.ok) return { ok: false, error: 'http_' + r.status, detail: data };
          if (data && typeof data === 'object' && data.ok === false) return data;
          return { ok: true, data: data };
        });
      })
      .catch(function (e) {
        return { ok: false, error: (e && e.name === 'AbortError') ? 'timeout' : 'network' };
      });
  }

  /* ---------------- الواجهة اللي app.js بيستخدمها ---------------- */

  window.TA3LOM_DB = {
    enabled: enabled,

    /* تسجيل دخول بالكود → توكن */
    login: function (code) { return call('app_login', { p_code: code }); },

    /* التحقق من توكن + اللي مفتوح للطالب */
    verify: function (token) { return call('app_verify', { p_token: token }); },

    /* حفظ محاولة: p = { grade, kind, lesson_idx|exam_idx, title, mcq_score, mcq_total,
                        essay_score, essay_max, final_score, final_total, duration_sec,
                        answers, essays } */
    saveAttempt: function (token, p) {
      return call('app_save_attempt', { p_token: token, p: p || {} });
    },

    /* نتايج الطالب نفسه */
    myResults: function (token, limit) {
      return call('app_my_results', { p_token: token, p_limit: limit || 100 });
    },

    /* طلب كود من التطبيق */
    requestCode: function (name, phone, grade, note) {
      return call('app_request_code', { p_name: name, p_phone: phone, p_grade: grade || 'g2', p_note: note || null });
    },

    /* لوحة الإدارة */
    adminStudents: function (key) { return call('app_admin_students', { p_admin_key: key }); },
    adminAttempts: function (key, limit) { return call('app_admin_attempts', { p_admin_key: key, p_limit: limit || 2000 }); },
    adminIssueCode: function (key, name, phone, grade, days) {
      return call('app_admin_issue_code', { p_admin_key: key, p_student_name: name, p_phone: phone || null, p_grade: grade || 'g2', p_days: days || null });
    }
  };
})();
