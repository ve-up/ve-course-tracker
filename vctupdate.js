/* VE Course Tracker v2.0 – shared by the 3 apps (VT app, Admin, Dashboard):
   - shows the version
   - checks GitHub (config.js) for a newer version on open, every 30 min and when the app comes back to the screen
   - "new version" pop-up with an "Update now" button that drops the old files and reloads */
(function () {
  'use strict';
  var CFGX = window.VCT_CONFIG || {}, CUR = String(CFGX.APP_VERSION || '0');
  var me = document.currentScript && document.currentScript.src, BASE = me ? me.replace(/vctupdate\.js(\?.*)?$/, '') : './';
  var lastCheck = 0, later = false, found = null;
  var HI = function () { var l = (document.documentElement.lang || 'hi'); return l.indexOf('en') !== 0; };
  var T = function (hi, en) { return HI() ? hi : en; };

  function cmp(a, b) { var x = String(a || '0').split('.'), y = String(b || '0').split('.'); for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (Number(x[i]) || 0) - (Number(y[i]) || 0); if (d) return d > 0 ? 1 : -1; } return 0; }

  function css() {
    if (document.getElementById('vctuCss')) return;
    var s = document.createElement('style'); s.id = 'vctuCss';
    s.textContent = '#vctuPop{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}' +
      '#vctuPop .b{background:#fff;color:#222;border-radius:14px;max-width:360px;width:100%;padding:18px;box-shadow:0 10px 30px rgba(0,0,0,.3);font-family:inherit}' +
      '#vctuPop h3{margin:0 0 6px;font-size:1.1rem}#vctuPop p{margin:6px 0;font-size:.9rem}#vctuPop .r{display:flex;gap:8px;margin-top:14px}' +
      '#vctuPop button{flex:1;min-height:42px;border-radius:10px;border:0;font:inherit;font-weight:700;cursor:pointer}#vctuPop .go{background:#1E8481;color:#fff}#vctuPop .no{background:#eee;color:#333}' +
      '#vctuPill{position:fixed;right:12px;bottom:76px;z-index:9998;background:#E7A740;color:#222;border:0;border-radius:20px;padding:8px 14px;font:inherit;font-weight:700;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer}' +
      '.vctu-ver{font-size:.75rem;opacity:.8}.vctu-ver a{color:inherit;text-decoration:underline;cursor:pointer;margin-left:6px}';
    document.head.appendChild(s);
  }

  function show(v) {
    found = v; css();
    var pill = document.getElementById('vctuPill'); if (pill) pill.remove();
    if (document.getElementById('vctuPop')) return;
    var d = document.createElement('div'); d.id = 'vctuPop';
    d.innerHTML = '<div class="b"><h3>🆕 ' + T('नया संस्करण उपलब्ध', 'New version available') + '</h3>' +
      '<p>' + T('आपका संस्करण', 'Your version') + ': <b>v' + CUR + '</b> → ' + T('नया', 'new') + ': <b>v' + v + '</b></p>' +
      '<p style="font-size:.8rem;color:#666">' + T('आपका भरा हुआ डेटा सुरक्षित रहेगा। अपडेट के बाद ऐप दोबारा खुलेगा।', 'Your saved data stays safe. The app reopens after the update.') + '</p>' +
      '<div class="r"><button class="no" id="vctuLater">' + T('बाद में', 'Later') + '</button><button class="go" id="vctuGo">' + T('अभी अपडेट करें', 'Update now') + '</button></div></div>';
    document.body.appendChild(d);
    document.getElementById('vctuGo').onclick = update;
    document.getElementById('vctuLater').onclick = function () { d.remove(); later = true; showPill(); };
  }
  function showPill() {
    if (!found || document.getElementById('vctuPill')) return; css();
    var p = document.createElement('button'); p.id = 'vctuPill'; p.textContent = '🆕 ' + T('अपडेट करें', 'Update') + ' v' + found;
    p.onclick = function () { p.remove(); show(found); };
    document.body.appendChild(p);
  }
  function note(msg) {
    css(); var d = document.createElement('div'); d.id = 'vctuPop';
    d.innerHTML = '<div class="b"><p>' + msg + '</p><div class="r"><button class="go" id="vctuOk">OK</button></div></div>';
    document.body.appendChild(d); document.getElementById('vctuOk').onclick = function () { d.remove(); };
  }

  /* ask GitHub which version is uploaded (bypasses every cache) */
  function check(manual) {
    lastCheck = Date.now();
    if (!navigator.onLine) { if (manual) note(T('इंटरनेट नहीं है – बाद में जाँचें।', 'No internet – check later.')); return Promise.resolve(null); }
    return fetch(BASE + 'config.js?vctcheck=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var m = t.match(/APP_VERSION\s*:\s*['"]([\d.]+)['"]/), v = m && m[1];
      if (v && cmp(v, CUR) > 0) { if (manual || !later) show(v); else { found = v; showPill(); } }
      else if (manual) note('✓ ' + T('आप नवीनतम संस्करण पर हैं', 'You have the latest version') + ' (v' + CUR + ')');
      return v;
    }).catch(function () { if (manual) note(T('जाँच नहीं हो सकी – इंटरनेट देखें।', 'Could not check – see internet.')); return null; });
  }

  /* drop this app's offline copy, refresh the browser cache of its files, reload */
  function update() {
    var b = document.getElementById('vctuGo'); if (b) { b.disabled = true; b.textContent = T('अपडेट हो रहा है…', 'Updating…'); }
    var here = location.href.split('#')[0].split('?')[0], dir = here.replace(/[^/]*$/, '');
    var files = [here].concat([].slice.call(document.querySelectorAll('script[src],link[rel=stylesheet],link[rel=manifest]')).map(function (e) { return e.src || e.href; }))
      .filter(function (u) { return u && u.indexOf(location.origin) === 0; }).concat(window.VCTU_EXTRA_FILES || []);
    var sw = navigator.serviceWorker && navigator.serviceWorker.getRegistrations ? navigator.serviceWorker.getRegistrations() : Promise.resolve([]);
    sw.then(function (regs) {
      // only this app's worker (the one whose scope is this page's folder)
      return Promise.all(regs.filter(function (r) { return r.scope === dir; }).map(function (r) { return r.unregister(); }));
    }).catch(function () {}).then(function () {
      if (!window.caches || !window.VCTU_CACHE_PREFIX) return;
      return caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf(window.VCTU_CACHE_PREFIX) === 0; }).map(function (k) { return caches.delete(k); })); });
    }).catch(function () {}).then(function () {
      return Promise.all(files.map(function (u) { return fetch(u, { cache: 'reload' }).catch(function () {}); }));
    }).then(function () { location.reload(); });
  }

  /* small "v1.9.1 · check for update" label for any element */
  function label(el, cls) {
    if (!el) return; css();
    var s = document.createElement('span'); s.className = 'vctu-ver ' + (cls || '');
    s.innerHTML = 'v' + CUR + '<a>' + T('अपडेट जाँचें', 'Check update') + '</a>';
    s.querySelector('a').onclick = function (e) { e.preventDefault(); e.stopPropagation(); check(true); };
    el.appendChild(s); return s;
  }

  window.VCTU = { version: CUR, cmp: cmp, check: check, show: show, update: update, label: label };
  setTimeout(function () { check(false); }, 4000);
  setInterval(function () { check(false); }, 30 * 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - lastCheck > 10 * 60000) check(false); });
})();
