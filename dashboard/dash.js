/* VE Course Tracker – Dashboard App v2.0: core – login, data, filters, tables, charts, ⓘ help, export (built from the Kaushal Pragati dashboard) */
'use strict';
var CFG = window.VCT_CONFIG;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var LANG = localStorage.getItem('vct_dash_lang') || 'hi';
function L(hi, en) { return LANG === 'en' ? (en || hi) : hi; }
function LL(pair) { var p = String(pair).split('|'); return LANG === 'en' ? (p[1] || p[0]) : p[0]; }
function toast(m, ms) { var t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.add('hidden'); }, ms || 3000); }
function modal(html, mount, wide) { var b = $('#modalBox'); b.className = 'modal-box' + (wide ? ' wide' : ''); b.innerHTML = html; $('#modal').classList.remove('hidden'); $('#modal').onclick = function (e) { if (e.target.id === 'modal') closeModal(); }; if (mount) mount(b); }
function closeModal() { $('#modal').classList.add('hidden'); $('#modalBox').innerHTML = ''; if (A.pendingRedraw) { A.pendingRedraw = false; var y = window.scrollY; shell(); window.scrollTo(0, y); } }
function opt(v, l, sel) { return '<option value="' + esc(v) + '"' + (String(sel) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>'; }
function r1(x) { return Math.round((Number(x) || 0) * 10) / 10; }
function pct(a, b) { return b > 0 ? Math.round(a / b * 1000) / 10 : 0; }
function fmtDT(ms) { if (!ms) return '—'; var d = new Date(Number(ms)); return isNaN(d) ? '—' : d.toLocaleString(LANG === 'en' ? 'en-IN' : 'hi-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
function fmtD(iso) { if (!iso) return '—'; var p = String(iso).split('-'); return p.length === 3 ? p[2] + '-' + p[1] + '-' + p[0].slice(2) : iso; }
function sum(a, f) { return a.reduce(function (s, x) { return s + (Number(f(x)) || 0); }, 0); }

var ERR = { wrong: L('ID या पासवर्ड गलत है', 'Wrong ID or password'), auth: L('सत्र समाप्त – दोबारा लॉगिन करें', 'Session expired – log in again'), forbidden: L('यह आपके दायरे में नहीं है', 'Outside your scope'), text: L('टिप्पणी बहुत छोटी है', 'Comment too short'),
  inactive: L('यह खाता निष्क्रिय है', 'This account is inactive'), dormant: L('खाता लंबे समय से इस्तेमाल नहीं हुआ, इसलिए निष्क्रिय – Super Admin से सक्रिय करवाएँ', 'Account unused for long and deactivated – ask the Super Admin'), locked: L('बहुत बार गलत पासवर्ड – खाता कुछ मिनट के लिए बंद है', 'Too many wrong passwords – locked for a few minutes'), weak: L('पासवर्ड कमज़ोर है (कम से कम 8 अक्षर, अक्षर व अंक दोनों)', 'Weak password (min 8 chars, letters and digits)') };
var A = { user: null, token: null, data: null, page: 'summary', f: {}, charts: {}, photoCache: {}, sub: {} };

function api(action, body) {
  var p = Object.assign({ action: action }, body || {}); if (A.user) { p.auid = A.user.uid; p.atoken = A.token; }
  return fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify(p), headers: { 'Content-Type': 'text/plain;charset=utf-8' } }).then(function (r) { return r.json(); })
    .then(function (j) { if (j.error === 'auth' && action !== 'adminLogin') { logout(ERR.auth); throw new Error(ERR.auth); } return j; });
}
function fail(r) { toast((r && (r.error === 'locked' && r.minutes ? L('बहुत बार गलत पासवर्ड – खाता ' + r.minutes + ' मिनट के लिए बंद है', 'Too many wrong passwords – locked for ' + r.minutes + ' min') : r.error === 'wrong' && r.left !== undefined && r.left <= 3 ? ERR.wrong + ' · ' + L('बचे प्रयास: ', 'attempts left: ') + r.left : ERR[r.error] || r.message || r.error)) || L('नेटवर्क त्रुटि', 'Network error'), 5000); }

/* ---------------- login ---------------- */
function viewLogin(msg) {
  $('#app').innerHTML = '<div class="login"><div class="logo">📊</div><h1 style="text-align:center">' + L('VE कोर्स ट्रैकर – डैशबोर्ड', 'VE Course Tracker – Dashboard') + '</h1><p class="small muted" style="text-align:center">' + L('VE पाठ्यक्रम प्रगति व VT अनुपालन – राज्य / ज़िला / VTP', 'VE course progress & VT compliance – State / District / VTP') + '</p>' +
    (msg ? '<div class="alert err">' + esc(msg) + '</div>' : '') +
    '<label>User ID</label><input id="lU" autocomplete="username"><label>' + L('पासवर्ड', 'Password') + '</label><input id="lP" type="password" autocomplete="current-password">' +
    '<button class="btn" id="lGo" style="width:100%;margin-top:14px">' + L('लॉगिन', 'Log in') + '</button>' +
    '<p class="tiny muted" style="text-align:center;margin-top:12px"><a href="#" id="lLang">' + (LANG === 'hi' ? 'English' : 'हिंदी') + '</a></p></div>';
  $('#lLang').onclick = function (e) { e.preventDefault(); setLang(LANG === 'hi' ? 'en' : 'hi'); viewLogin(msg); };
  $('#lP').onkeydown = function (e) { if (e.key === 'Enter') go(); }; $('#lGo').onclick = go;
  function go() {
    var b = $('#lGo'); b.disabled = true;
    api('adminLogin', { uid: $('#lU').value.trim(), pw: $('#lP').value, app: 'dash' }).then(function (r) {
      b.disabled = false; if (!r.ok) return fail(r);
      A.user = r.user; A.token = r.token;
      var pw0 = $('#lP').value, fin = function () { sessionStorage.setItem('vct_dash', JSON.stringify({ user: r.user, token: A.token })); load(); };
      if (!r.mustChange) return fin();
      modal('<h2>🔑 ' + L('नया पासवर्ड बनाएँ', 'Set a new password') + '</h2><p class="small">' + L('पहली बार लॉगिन – आगे बढ़ने से पहले अपना नया पासवर्ड बनाएँ।', 'First login – choose your own new password to continue.') + '</p><label>' + L('नया पासवर्ड (कम से कम 8 अक्षर, अक्षर व अंक)', 'New password (min 8, letters and digits)') + '</label><input id="mcN" type="password"><label>' + L('दोबारा', 'Repeat') + '</label><input id="mcN2" type="password"><div class="btns"><button class="btn ghost" id="mcNo">' + L('लॉगआउट', 'Log out') + '</button><button class="btn" id="mcOk">' + 'Submit' + '</button></div>', function (bx) {
        $('#mcNo', bx).onclick = function () { closeModal(); logout(); };
        $('#mcOk', bx).onclick = function () {
          var n = $('#mcN', bx).value; if (n !== $('#mcN2', bx).value) return toast(L('दोनों पासवर्ड मेल नहीं खाते', 'Passwords do not match'));
          if (n.length < 8 || !/\d/.test(n) || !/[A-Za-z]/.test(n)) return toast(ERR.weak);
          api('adminChangePassword', { oldPw: pw0, newPw: n }).then(function (x) { if (!x.ok) return fail(x); closeModal(); toast(L('पासवर्ड बदला ✓', 'Password changed ✓')); fin(); });
        };
      });
      $('#modal').onclick = null;
    }).catch(function () { b.disabled = false; toast(L('नेटवर्क त्रुटि', 'Network error')); });
  }
}
function logout(msg) { DC.clear(); sessionStorage.removeItem('vct_dash'); A.user = null; A.token = null; A.data = null; viewLogin(msg); }
function setLang(l) { LANG = l; localStorage.setItem('vct_dash_lang', l); document.documentElement.lang = l; }

/* ---------------- v2.1 browser cache (IndexedDB): open with the saved copy at once, check the server in the background ---------------- */
var DC = (function () {
  var dbp = null;
  function db() { if (!dbp) dbp = new Promise(function (ok, no) { if (!window.indexedDB) return no(new Error('no idb')); var q = indexedDB.open('vct_dash_cache', 1); q.onupgradeneeded = function () { q.result.createObjectStore('d'); }; q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; }); return dbp; }
  function tx(mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('d', mode), st = t.objectStore('d'), r = fn(st); t.oncomplete = function () { ok(r && r.result); }; t.onerror = function () { no(t.error); }; }); }); }
  return {
    get: function (k) { return tx('readonly', function (st) { return st.get(k); }).catch(function () { return null; }); },
    put: function (k, v) { return tx('readwrite', function (st) { st.put(v, k); }).catch(function () {}); },
    clear: function () { return tx('readwrite', function (st) { st.clear(); }).catch(function () {}); }
  };
})();
function ckey() { return 'snap_' + (A.user ? String(A.user.uid).toLowerCase() : ''); }
function setUpd(on) { A.updating = on; var t = $('#upTag'); if (t) t.classList.toggle('hidden', !on); }

/* ---------------- data ---------------- */
function load(keepPage) {
  if (A.data) return fetchFresh(true);
  $('#app').innerHTML = '<div class="splash">' + L('डेटा लोड हो रहा है…', 'Loading data…') + '</div>';
  return DC.get(ckey()).then(function (c) {
    if (c && c.data && c.at) {   // saved copy → show at once
      A.haveAt = c.at; prepare(c.data); A.user = c.data.meta.user || A.user;
      if (!keepPage) { var h = location.hash.slice(1); if (PAGES.some(function (p) { return p[0] === h; })) A.page = h; }
      A.updating = true; shell();
      return fetchFresh(true);
    }
    return fetchFresh(keepPage);
  });
}
function fetchFresh(keepPage) {
  var had = !!A.data;
  return api('dashData', { have: had ? A.haveAt : 0 }).then(function (r) {
    if (r.ok && r.same) { setUpd(false); return; }
    if (!r.ok) { setUpd(false); if (!A.data) $('#app').innerHTML = '<div class="splash">' + L('डेटा लोड नहीं हो सका', 'Could not load data') + '<br><span class="small">' + esc(r.message || r.error || '') + '</span><br><br><button class="btn" onclick="load()">↻ ' + L('फिर से कोशिश करें', 'Try again') + '</button> <button class="btn ghost" onclick="logout()">' + L('लॉगआउट', 'Log out') + '</button></div>'; return fail(r); }
    DC.put(ckey(), { at: r.at || r.data.meta.at, data: r.data }); A.haveAt = r.at || r.data.meta.at;
    prepare(r.data); A.user = r.data.meta.user || A.user;
    if (!keepPage) { var h = location.hash.slice(1); if (PAGES.some(function (p) { return p[0] === h; })) A.page = h; }
    A.updating = false;
    if (had && !$('#modal').classList.contains('hidden')) { setUpd(false); toast(L('नए आँकड़े आ गए – खिड़की बंद करने पर दिखेंगे', 'New data arrived – shown when you close this window'), 4000); A.pendingRedraw = true; return; }
    var y = window.scrollY; shell(); if (had) window.scrollTo(0, y);
  }).catch(function (e) { setUpd(false); if (!A.data) $('#app').innerHTML = '<div class="splash">' + esc(e.message) + '<br><button class="btn" onclick="load()">↻</button></div>'; });
}
function prepare(D) {
  ['sections', 'lo', 'vts', 'weeks', 'quality', 'checkins', 'sessions'].forEach(function (k) { D[k] = D[k] || []; }); D.los = D.los || {}; D.meta = D.meta || {};
  A.data = D; D.pastWarn = D.pastWarn || []; D.secById = {}; D.sections.forEach(function (s) { s.schoolLabel = (s.school || s.udise) + ' (' + s.udise + ')'; s.vtLabel = s.vt + ' – ' + (s.vtName || ''); s.secLabel = s.jrName + ' · ' + L('कक्षा ', 'Class ') + s.cls; D.secById[s.id] = s; });
  D.loBySec = {}; D.lo.forEach(function (r) { (D.loBySec[r[0]] = D.loBySec[r[0]] || []).push(r); });
  D.vtById = {}; D.vts.forEach(function (v) { D.vtById[String(v.vt).toLowerCase()] = v; });
  RL = D.meta.rules || {};
}
var RL = {};
function listLabel(name, code) { var l = ((A.data.meta.lists || {})[name] || []).filter(function (x) { return x.code === code; })[0]; return l ? (LANG === 'en' ? l.en || l.hi : l.hi) : code; }
function vtOf(s) { return A.data.vtById[String(s.vt).toLowerCase()] || {}; }

/* ---------------- filters ---------------- */
var FKEYS = [['district', 'ज़िला|District', function (s) { return s.district; }], ['block', 'ब्लॉक|Block', function (s) { return s.block; }], ['udise', 'स्कूल|School', function (s) { return s.udise; }, function (s) { return s.schoolLabel; }],
  ['vt', 'VT', function (s) { return s.vt; }, function (s) { return s.vtLabel; }], ['vtp', 'VTP', function (s) { return s.vtp; }], ['jr', 'जॉब रोल|Job role', function (s) { return s.jr; }, function (s) { return s.jrName; }], ['cls', 'कक्षा|Class', function (s) { return String(s.cls); }]];
function passF(s, upto) { for (var i = 0; i < FKEYS.length && (upto === undefined || i < upto); i++) { var k = FKEYS[i][0], v = A.f[k]; if (v && String(FKEYS[i][2](s)) !== v) return false; } return true; }
function SEC() { return A.data.sections.filter(function (s) { return passF(s); }); }
function secSet(list) { var o = {}; (list || SEC()).forEach(function (s) { o[s.id] = s; }); return o; }
function VTS() { var o = {}; SEC().forEach(function (s) { o[String(s.vt).toLowerCase()] = 1; }); return A.data.vts.filter(function (v) { return o[String(v.vt).toLowerCase()]; }); }
function filtersHtml() {
  return '<div class="filters">' + FKEYS.map(function (fk, i) {
    var opts = {}; A.data.sections.filter(function (s) { return passF(s, i); }).forEach(function (s) { var v = String(fk[2](s) || ''); if (v) opts[v] = fk[3] ? fk[3](s) : v; });
    var keys = Object.keys(opts).sort(function (a, b) { return String(opts[a]).localeCompare(String(opts[b]), undefined, { numeric: true }); });
    return '<select data-f="' + fk[0] + '" class="' + (A.f[fk[0]] ? 'set' : '') + '" title="' + esc(LL(fk[1])) + '"><option value="">' + esc(LL(fk[1])) + ': ' + L('सभी', 'All') + '</option>' + keys.map(function (k) { return opt(k, opts[k], A.f[fk[0]] || ''); }).join('') + '</select>';
  }).join('') + '<button class="btn ghost sm" id="fClear">✕ ' + L('फ़िल्टर हटाएँ', 'Clear') + '</button></div>' +
  '<div class="printf">' + L('फ़िल्टर: ', 'Filters: ') + (FKEYS.filter(function (k) { return A.f[k[0]]; }).map(function (k) { return LL(k[1]) + ' = ' + A.f[k[0]]; }).join(', ') || L('सभी', 'All')) + '</div>';
}
function bindFilters() {
  $$('[data-f]').forEach(function (el) { el.onchange = function () { var i = FKEYS.map(function (k) { return k[0]; }).indexOf(el.dataset.f); A.f[el.dataset.f] = el.value;
    for (var j = i + 1; j < FKEYS.length; j++) { var kk = FKEYS[j][0]; if (A.f[kk] && !A.data.sections.some(function (s) { return passF(s, j + 1); })) A.f[kk] = ''; }
    renderTop(); renderPage(); }; });
  $('#fClear').onclick = function () { A.f = {}; renderTop(); renderPage(); };
}

/* ---------------- shell ---------------- */
var PAGES = [['summary', '▦', 'सारांश|Summary'], ['classes', '📚', 'कक्षा व LO स्थिति|Class & LO status'], ['vtpw', '🏢', 'VTP-वार ट्रैकिंग|VTP-wise tracking'], ['jrw', '🛠', 'जॉब रोल-वार ट्रैकिंग|Job role-wise tracking'], ['secw', '🧩', 'सेक्टर-वार ट्रैकिंग|Sector-wise tracking'], ['ranking', '⇅', 'रैंकिंग व शेष सूचियाँ|Ranking & pending'], ['vt', '✔', 'VT अनुपालन|VT compliance'],
  ['attendance', '👥', 'उपस्थिति व उपचारात्मक|Attendance & remedial'], ['trend', '📈', 'साप्ताहिक रुझान|Weekly trend'], ['quality', '⚑', 'डेटा गुणवत्ता|Data quality'], ['profile', '🏫', 'स्कूल / VT प्रोफ़ाइल|School / VT profile'], ['comments', '💬', 'टिप्पणियाँ|Comments']];
var ROLE = { SuperAdmin: 'Super Admin', StateViewer: 'राज्य स्तर|State', DistrictViewer: 'ज़िला दर्शक|District viewer', VTPViewer: 'VTP दर्शक|VTP viewer' };
function shell() {
  var u = A.user, openC = sum(A.data.vts, function (v) { return v.openComments; });
  $('#app').innerHTML = '<div class="shell"><aside class="side" id="side"><div class="brand"><b>' + L('VE कोर्स ट्रैकर', 'VE Course Tracker') + '</b><span>' + L('पाठ्यक्रम प्रगति डैशबोर्ड', 'Course progress dashboard') + '</span></div><nav class="nav">' +
    PAGES.map(function (p) { return '<button data-p="' + p[0] + '" class="' + (A.page === p[0] ? 'on' : '') + '"><span class="ic">' + p[1] + '</span>' + esc(LL(p[2])) + (p[0] === 'comments' && openC ? '<span class="cnt">' + openC + '</span>' : '') + '</button>'; }).join('') +
    '</nav><div class="foot"><b>' + esc(u.name) + '</b><br>' + esc(LL(ROLE[u.role] || u.role)) + (u.scope && u.scope !== 'ALL' ? ' · ' + esc(u.scope) : '') + '<br><button id="bLang">' + (LANG === 'hi' ? 'English' : 'हिंदी') + '</button><button id="bOut">⎋ ' + L('लॉगआउट', 'Log out') + '</button></div></aside>' +
    '<div class="main"><div class="top" id="top"></div><div class="content" id="content"></div></div></div>';
  $$('[data-p]').forEach(function (b) { b.onclick = function () { go(b.dataset.p); $('#side').classList.remove('open'); }; });
  $('#bLang').onclick = function () { setLang(LANG === 'hi' ? 'en' : 'hi'); shell(); };
  $('#bOut').onclick = function () { logout(); };
  renderTop(); renderPage();
}
function go(p, sub) { A.page = p; if (sub) A.sub[p] = sub; location.hash = p; $$('[data-p]').forEach(function (b) { b.classList.toggle('on', b.dataset.p === p); }); renderTop(); renderPage(); window.scrollTo(0, 0); }
function renderTop() {
  var m = A.data.meta, title = LL(PAGES.filter(function (p) { return p[0] === A.page; })[0][2]);
  $('#top').innerHTML = '<div class="row1"><button class="menu-btn" id="mBtn">☰</button><h1>' + esc(title) + '</h1><span class="fresh">' + L('आँकड़े: ', 'Data as of: ') + fmtDT(m.at) + '</span><span id="upTag" class="uptag' + (A.updating ? '' : ' hidden') + '">⟳ ' + L('अपडेट हो रहा है…', 'Updating…') + '</span>' +
    '<span class="acts tools"><button class="btn ghost sm" id="refreshBtn" title="' + L('सर्वर पर नई गणना (10 मिनट में एक बार)', 'Recalculate on server (once in 10 min)') + '">↻ ' + L('अभी ताज़ा करें', 'Refresh now') + '</button><button class="btn ghost sm" id="printBtn">🖨 PDF / ' + L('प्रिंट', 'Print') + '</button></span></div>' +
    (m.noCur ? '<div class="alert err" style="margin-top:6px">' + L('पाठ्यक्रम शीट नहीं जुड़ी – LO-स्तर आँकड़े शून्य हैं (Admin: VE Tracker → पाठ्यक्रम शीट जोड़ें)', 'Curriculum sheet not linked – LO figures are zero') + '</div>' : '') + (A.page === 'comments' ? '' : filtersHtml());
  $('#mBtn').onclick = function () { $('#side').classList.toggle('open'); };
  $('#printBtn').onclick = function () { window.print(); };
  $('#refreshBtn').onclick = refreshNow;
  if (A.page !== 'comments') bindFilters();
}
function refreshNow() {
  var b = $('#refreshBtn'); b.disabled = true; b.textContent = '↻ ' + L('गणना हो रही है…', 'Calculating…');
  api('dashRefresh').then(function (r) {
    if (!r.ok && r.error === 'cooldown') toast(L('अभी-अभी ताज़ा हुआ था – ' + r.wait + ' मिनट बाद फिर कोशिश करें। अभी के आँकड़े लोड कर रहे हैं।', 'Refreshed recently – try again in ' + r.wait + ' min. Loading the latest data.'), 4500);
    else if (!r.ok) fail(r); else toast(L('नई गणना पूरी ✓', 'Recalculated ✓'));
    return fetchFresh(true);
  }).catch(function () {}).then(function () { var x = $('#refreshBtn'); if (x) x.disabled = false; });
}
function renderPage() {
  Object.keys(A.charts).forEach(function (k) { try { A.charts[k].destroy(); } catch (e) {} }); A.charts = {};
  var c = $('#content'); c.innerHTML = '';
  if (!A.data.sections.length && A.page !== 'comments') { c.innerHTML = '<div class="card empty">' + L('आपके दायरे में अभी कोई कक्षा नहीं है (या VT ने अभी sync नहीं किया)।', 'No classes in your scope yet (or VTs have not synced).') + '</div>'; return; }
  try { PAGE_FN[A.page](c); } catch (e) { console.error(e); c.innerHTML = '<div class="card alert err">' + esc(e.message) + '</div>'; }
}
var PAGE_FN = {};

/* ---------------- UI blocks ---------------- */
function kpi(v, label, sub, cls, info, barPct, mark) {
  return '<div class="kpi ' + (cls || '') + '">' + (info ? '<button class="info" data-info="' + info + '">i</button>' : '') + '<div class="v">' + v + '</div><div class="l">' + label + '</div>' + (sub ? '<div class="s">' + sub + '</div>' : '') +
    (barPct !== undefined ? '<div class="bar"><i style="width:' + Math.max(0, Math.min(100, barPct)) + '%"></i>' + (mark !== undefined ? '<em style="left:' + Math.max(0, Math.min(100, mark)) + '%"></em>' : '') + '</div>' : '') + '</div>';
}
function card(id, title, info, tools, cls) { return '<div class="card ' + (cls || '') + '" id="' + id + '"><div class="card-h"><h2>' + title + '</h2>' + (tools || '') + (info ? '<button class="info" data-info="' + info + '" title="' + L('कैसे पढ़ें / गणना', 'How to read / calculation') + '">i</button>' : '') + '</div><div class="card-b"></div></div>'; }
function bindInfo(root) { $$('[data-info]', root || document).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); showInfo(b.dataset.info); }; }); }
function statusPill(st) { var t = { ok: '🟢 ' + L('समय पर', 'On track'), slow: '🟡 ' + L('थोड़ा पीछे', 'Slightly behind'), behind: '🔴 ' + L('बहुत पीछे', 'Far behind'), na: '⚪ ' + L('अभी नहीं', 'Not yet') }[st || 'na']; return '<span class="pill st-' + (st || 'na') + '">' + t + '</span>'; }
function paceStatus(p) { return p === null || p === undefined || p === '' ? 'na' : p >= RL.pace_green ? 'ok' : p >= RL.pace_amber ? 'slow' : 'behind'; }
var LV = { v: 'पूर्ण – सत्यापित|Completed – verified', c: 'पूर्ण – असत्यापित|Completed – unverified', g: 'जारी|Going', s: 'शुरू हुआ|Started', n: 'शुरू नहीं|Not started' };
function lvPill(st) { return '<span class="pill lv-' + st + '">' + esc(LL(LV[st])) + '</span>'; }
function whyText(w) { return (w || '').split('').map(function (c) { return { h: L('कुल घंटे ' + RL.verify_hours_pct + '% से कम', 'hours < ' + RL.verify_hours_pct + '%'), x: L('प्रैक्टिकल घंटे ' + RL.verify_practical_pct + '% से कम', 'practical hours < ' + RL.verify_practical_pct + '%'), p: L('प्रायोगिक सत्र नहीं', 'no practical session'), t: L('थ्योरी टॉपिक टिक ' + RL.verify_tick_pct + '% से कम', 'theory ticks < ' + RL.verify_tick_pct + '%'), q: L('प्रायोगिक गतिविधि टिक ' + RL.verify_tick_pct + '% से कम', 'practical ticks < ' + RL.verify_tick_pct + '%') }[c]; }).join('; '); }

/* ---- sortable / searchable / exportable table ---- */
var TBL = {};
function table(host, id, cols, rows, o) {
  o = o || {}; var st = TBL[id] = TBL[id] || { sort: o.sort === undefined ? null : o.sort, dir: o.dir || -1, q: '', limit: o.limit || 100, open: {} };
  st.cols = cols; st.rows = rows; st.o = o; st.host = host;
  host.innerHTML = '<div class="tools" style="margin-bottom:8px">' + (o.search !== false ? '<input placeholder="🔍 ' + L('खोजें…', 'Search…') + '" data-tq="' + id + '" value="' + esc(st.q) + '">' : '') + '<span class="tiny muted" data-tn="' + id + '"></span><span style="flex:1"></span>' +
    (o.extraTools || '') + '<button class="btn ghost sm" data-tx="' + id + '">⬇ Excel</button><button class="btn ghost sm" data-tc="' + id + '">⬇ CSV</button></div><div class="tw"><table class="t" id="t_' + id + '"></table></div>';
  var q = $('[data-tq="' + id + '"]', host); if (q) q.oninput = function () { st.q = q.value; st.limit = o.limit || 100; draw(); };
  $('[data-tx="' + id + '"]', host).onclick = function () { exportTable(id, 'xlsx'); };
  $('[data-tc="' + id + '"]', host).onclick = function () { exportTable(id, 'csv'); };
  draw();
  function draw() {
    var list = viewRows(st), shown = list.slice(0, st.limit);
    $('[data-tn="' + id + '"]', host).textContent = list.length + ' ' + L('पंक्तियाँ', 'rows');
    var h = '<thead><tr>' + cols.map(function (c, i) { return '<th class="' + (c.num ? 'num' : '') + '" data-ts="' + i + '" title="' + esc(c.tip || '') + '">' + c.l + (st.sort === i ? (st.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
    shown.forEach(function (r, k) {
      var key = o.key ? o.key(r) : k, isOpen = o.expand && st.open[key];
      h += '<tr class="' + (o.expand || o.onRow ? 'click' : '') + (isOpen ? ' open' : '') + '" data-tr="' + esc(key) + '">' + cols.map(function (c) { var v = c.v(r); return '<td class="' + (c.num ? 'num' : '') + '">' + (c.h ? c.h(r) : esc(v === null || v === undefined ? '' : v)) + '</td>'; }).join('') + '</tr>';
      if (isOpen) h += '<tr><td class="exp" colspan="' + cols.length + '" data-exp="' + esc(key) + '"></td></tr>';
    });
    if (!list.length) h += '<tr><td colspan="' + cols.length + '" class="empty">' + L('कोई पंक्ति नहीं', 'No rows') + '</td></tr>';
    var t = $('#t_' + id, host); t.innerHTML = h + '</tbody>';
    var more = host.querySelector('.more'); if (more) more.remove();
    if (list.length > st.limit) { var d = document.createElement('div'); d.className = 'more'; d.innerHTML = '<button class="btn ghost sm">' + L('और दिखाएँ', 'Show more') + ' (' + (list.length - st.limit) + ')</button>'; d.firstChild.onclick = function () { st.limit += 200; draw(); }; host.appendChild(d); }
    $$('[data-ts]', t).forEach(function (th) { th.onclick = function () { var i = +th.dataset.ts; if (st.sort === i) st.dir = -st.dir; else { st.sort = i; st.dir = cols[i].num ? -1 : 1; } draw(); }; });
    $$('[data-tr]', t).forEach(function (tr) {
      tr.onclick = function (e) {
        if (e.target.closest('button,a,select,input')) return;
        var key = tr.dataset.tr, row = shown.filter(function (r, k) { return String(o.key ? o.key(r) : k) === key; })[0];
        if (o.expand) { st.open[key] = !st.open[key]; draw(); } else if (o.onRow) o.onRow(row);
      };
    });
    if (o.expand) $$('[data-exp]', t).forEach(function (td) { var key = td.dataset.exp, row = shown.filter(function (r, k) { return String(o.key ? o.key(r) : k) === key; })[0]; if (row) o.expand(td, row); });
    if (o.after) o.after(t);
    bindInfo(t);
  }
  st.redraw = draw;
}
function viewRows(st) {
  var q = st.q.trim().toLowerCase(), cols = st.cols;
  var list = st.rows.filter(function (r) { return !q || cols.some(function (c) { var v = c.v(r); return String(v === null || v === undefined ? '' : v).toLowerCase().indexOf(q) >= 0; }); });
  if (st.sort !== null && cols[st.sort]) {
    var c = cols[st.sort];
    list = list.slice().sort(function (a, b) { var x = c.s ? c.s(a) : c.v(a), y = c.s ? c.s(b) : c.v(b); if (x === null || x === undefined || x === '') return 1; if (y === null || y === undefined || y === '') return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * st.dir; });
  }
  return list;
}
function exportTable(id, kind) {
  var st = TBL[id], rows = viewRows(st), head = st.cols.map(function (c) { return c.x || c.l.replace(/<[^>]+>/g, ''); });
  var data = [head].concat(rows.map(function (r) { return st.cols.map(function (c) { var v = c.v(r); return v === null || v === undefined ? '' : v; }); }));
  saveRows('VCT_' + id, data, kind);
}
function saveRows(base, data, kind) {
  var head = data[0], name = base + '_' + new Date().toISOString().slice(0, 10);
  if (kind === 'xlsx' && window.XLSX) { var wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(data); ws['!cols'] = head.map(function () { return { wch: 18 }; }); XLSX.utils.book_append_sheet(wb, ws, 'Data'); XLSX.writeFile(wb, name + '.xlsx'); return; }
  var csv = '﻿' + data.map(function (r) { return r.map(function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name + '.csv'; a.click();
}

/* ---- charts ---- */
var COL = { primary: '#1D3256', teal: '#1E8481', gold: '#E7A740', red: '#A8323A', purple: '#5B1E6B', powder: '#8fa3d6', grey: '#B5B5AF', slow: '#D99A2B' };
function chart(host, id, cfg, cls) {
  host.innerHTML = '<div class="chart ' + (cls || '') + '"><canvas id="c_' + id + '"></canvas></div>';
  if (!window.Chart) { host.innerHTML = '<p class="small muted">' + L('चार्ट लाइब्रेरी लोड नहीं हुई (इंटरनेट जाँचें)।', 'Chart library not loaded.') + '</p>'; return; }
  cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } } }, cfg.options || {});
  A.charts[id] = new Chart($('#c_' + id, host), cfg);
}
function body(id) { return $('#' + id + ' .card-b'); }

/* ---------------- help (ⓘ) – thresholds come from the Admin app rules ---------------- */
function showInfo(key) {
  var R = RL, T = {
    finish: [L('सत्र-अंत तक पूरा होगा?', 'Will it finish by term end?'), L('<p><b>बाकी घंटे</b> = कक्षा के कुल निर्धारित घंटे − अब तक के क्रेडिट घंटे (पिछला रिकॉर्ड + ऐप)।</p><p><b>संभव घंटे</b> = आज के बाद सत्र-अंत तक के कार्य-दिवस (Admin कैलेंडर, बाकी महीने सोम–शनि) × (साप्ताहिक कक्षाएँ ÷ 6) × पीरियड के मिनट ÷ 60।</p><p>संभव ≥ बाकी → ✅, नहीं तो 🔴 (कमी के घंटे)। सत्र-अंत: कक्षा 9/11 = ' + (R.term_end_default || '') + ', कक्षा 10/12 = ' + (R.term_end_board || '') + ' (Admin)।</p>', '<p><b>Hours left</b> = planned hours − credited hours so far (past record + app).</p><p><b>Possible hours</b> = working days from tomorrow to term end (Admin calendar, other months Mon–Sat) × (classes per week ÷ 6) × minutes per period ÷ 60.</p><p>Possible ≥ left → ✅, else 🔴 (hours short). Term end: Class 9/11 = ' + (R.term_end_default || '') + ', Class 10/12 = ' + (R.term_end_board || '') + ' (Admin).</p>')],
    past: [L('पिछला रिकॉर्ड (अप्रैल–दिसंबर)', 'Past record (April–December)'), L('<p>VT ने तय दिनों में हर कक्षा का महीने-वार रिकॉर्ड भरा: दिन (= पीरियड) और इकाई / LO / टॉपिक की स्थिति (महीने के आखिरी दिन तक)। पूरा LO = पूरे घंटे; आंशिक LO = टिक किए टॉपिक का हिस्सा (टॉपिक न हों तो 25/50/75/90%)।</p><p>कवरेज बार में <b>गहरा हिस्सा = पिछला रिकॉर्ड</b>, हल्का = ऐप से। Check-in, उपस्थिति और साप्ताहिक आँकड़े सिर्फ़ ऐप शुरू होने से।</p>', '<p>In the set days the VT filled each class month by month: days (= periods) and unit / LO / topic status (as on the month\'s last day). Done LO = full hours; partial LO = share of topics ticked (25/50/75/90% when there are no topics).</p><p>In coverage bars the <b>dark part = past record</b>, light = app. Check-in, attendance and weekly figures start from the app\'s start only.</p>')],
    pastfill: [L('पिछला रिकॉर्ड – भरने की स्थिति', 'Past record – filling status'), L('<p>हर कक्षा में कितने महीने भरे गए (अप्रैल–दिसंबर = ' + '9)। पूरा = सभी महीने; अधूरा = कुछ; नहीं = एक भी नहीं। नीचे बाकी VT की सूची – पीछा करने के लिए।</p>', '<p>How many months each class has filled (April–December = 9). Complete = all months; partial = some; none = not one. The list below shows VTs still pending, for follow-up.</p>')],
    monthly: [L('महीने-वार प्रगति', 'Monthly progress'), L('<p>हर महीने के अंत तक का <b>घंटे-आधारित कवरेज</b> = हर LO के पढ़ाए घंटे (LO के निर्धारित घंटों तक) ÷ कुल निर्धारित घंटे। अप्रैल–दिसंबर पिछले रिकॉर्ड से, जनवरी से रोज़ की एंट्री से।</p>', '<p><b>Hours-based coverage</b> at each month end = hours taught per LO (capped at its plan) ÷ total planned hours. April–December from the past record, January onward from daily entries.</p>')],
    lowise: [L('LO-वार स्थिति (जॉब रोल)', 'LO-wise status (job role)'), L('<p>चुने गए जॉब रोल व कक्षा की सभी कक्षाओं में हर LO: कितने % कक्षाओं में पूरा, कितने में जारी/शुरू, कितने में शुरू नहीं; और औसत थ्योरी / प्रैक्टिकल घंटे % (LO के निर्धारित घंटों में से)। कम % वाले LO = अक्सर छूट रहे या देर से।</p>', '<p>For every LO of the chosen job role and class, across its classes: % of classes complete, going/started, not started; and average theory / practical hours % of the LO\'s plan. Low % LOs = often skipped or late.</p>')],
    dimtree: [L('स्तर-वार तालिका', 'Level table'), L('<p>पंक्ति पर टैप करें – अगला स्तर खुलेगा; कक्षा पर टैप → इकाई → LO। "यहाँ तक खोलें" से सब एक स्तर तक खुलता है। कवरेज बार: गहरा = पिछला रिकॉर्ड, हल्का = ऐप। सत्र-अंत: ✅ पूरा होगा / 🔴 नहीं होगा (कक्षाओं की गिनती)।</p>', '<p>Tap a row to open the next level; tap a class → units → LOs. "Show down to" opens all rows to a level. Coverage bar: dark = past record, light = app. Term end: ✅ will finish / 🔴 won\'t (class counts).</p>')],
    coverage: [L('कवरेज %', 'Coverage %'), L('<p>कक्षा के सभी सक्रिय LO के <b>निर्धारित घंटों</b> में से मिला "क्रेडिट":</p><ul><li>सत्यापित LO = पूरे निर्धारित घंटे</li><li>बाकी LO = दर्ज घंटे, पर अधिकतम निर्धारित का <b>' + R.credit_cap_pct + '%</b></li></ul><p>कवरेज = Σ क्रेडिट ÷ Σ निर्धारित × 100। लाल निशान = अब तक बीता सत्र-समय %। उपचारात्मक घंटे नहीं जुड़ते।</p>',
      '<p>Credit earned out of the <b>planned hours</b> of all active LOs of the class: verified LO = full planned hours; others = logged hours capped at <b>' + R.credit_cap_pct + '%</b>.</p><p>Coverage = Σ credit ÷ Σ planned × 100. Red mark = share of term gone. Remedial hours do not count.</p>')],
    pace: [L('Pace व स्थिति', 'Pace & status'), L('<p>Pace = <b>उपयोगी घंटे</b> (हर LO के घंटे उसकी निर्धारित सीमा तक) ÷ (कुल निर्धारित घंटे × बीता सत्र-समय) × 100।</p><ul><li>🟢 समय पर: ≥ ' + R.pace_green + '%</li><li>🟡 थोड़ा पीछे: ' + R.pace_amber + '–' + R.pace_green + '%</li><li>🔴 बहुत पीछे: < ' + R.pace_amber + '%</li><li>⚪ सत्र शुरू नहीं</li></ul><p>सत्र-समय: राज्य की तिथियाँ ' + R.term_start_default + ' → ' + R.term_end_default + ' (Admin ऐप) – या VT ने कारण सहित कक्षा के लिए अपनी तिथि दी हो। <b>अनुमानित समाप्ति</b> = इसी रफ़्तार से पूरा पाठ्यक्रम कब पूरा होगा (5+ सत्र के बाद)।</p>',
      '<p>Pace = <b>useful hours</b> (each LO up to its planned hours) ÷ (total planned × share of term gone) × 100. 🟢 ≥ ' + R.pace_green + '% · 🟡 ' + R.pace_amber + '–' + R.pace_green + '% · 🔴 below.</p><p>Term: state dates ' + R.term_start_default + ' → ' + R.term_end_default + ' (Admin app) or the class\'s own dates given by the VT with a reason. <b>Projected finish</b> = when the course ends at the current speed (after 5+ sessions).</p>')],
    lostatus: [L('LO स्थिति व सत्यापन', 'LO status & verification'), L('<ul><li><b>शुरू नहीं</b> · <b>शुरू हुआ</b> · <b>जारी</b></li><li><b>पूर्ण – असत्यापित</b>: अपने-आप पूरा (सभी टॉपिक टिक + घंटे पूरे) पर सत्यापन की कोई शर्त अधूरी</li><li><b>पूर्ण – सत्यापित</b>: कुल घंटे ≥ ' + R.verify_hours_pct + '%; प्रायोगिक LO में प्रैक्टिकल घंटे ≥ ' + R.verify_practical_pct + '%; थ्योरी व प्रायोगिक टिक ≥ ' + R.verify_tick_pct + '%</li></ul><p>इस ऐप में सत्र फ़ोटो नहीं है, इसलिए फ़ोटो की शर्त नहीं।</p>',
      '<ul><li><b>Not started</b> · <b>Started</b> · <b>Going</b></li><li><b>Completed – unverified</b>: completed automatically (all topics/activities ticked + hours ≥ ' + R.verify_hours_pct + '%) but a verification condition is missing</li><li><b>Completed – verified</b>: hours ≥ ' + R.verify_hours_pct + '%; practical LOs: practical hours ≥ ' + R.verify_practical_pct + '%; theory and practical ticks ≥ ' + R.verify_tick_pct + '%</li></ul><p>No session photo in this app, so no photo condition.</p>')],
    thpr: [L('थ्योरी / प्रैक्टिकल', 'Theory / practical'), L('<p>हर पीरियड का प्रकार: थ्योरी = पूरा थ्योरी में, प्रैक्टिकल = पूरा प्रैक्टिकल में, मिश्रित = आधा थ्योरी, आधा प्रैक्टिकल, उपचारात्मक = प्रगति में नहीं। हर LO के घंटे उसके निर्धारित थ्योरी/प्रैक्टिकल तक गिने जाते हैं। <b>प्रैक्टिकल हिस्सा</b> = प्रैक्टिकल ÷ (थ्योरी + प्रैक्टिकल); ' + R.practical_share_warn + '% (या पाठ्यक्रम का हिस्सा, जो कम हो) से कम = चेतावनी।</p>',
      '<p>Period type: theory = all theory, practical = all practical, mix = half theory, half practical, remedial = not progress. Each LO counts up to its planned theory/practical. <b>Practical share</b> = practical ÷ (theory + practical); below ' + R.practical_share_warn + '% (or the curriculum share, if lower) = warning.</p>')],
    attendance: [L('उपस्थिति व उपचारात्मक', 'Attendance & remedial'), L('<p>उपस्थिति % = Σ उपस्थित ÷ Σ नामांकित (जिन सत्रों में कक्षा हुई)। "कम उपस्थिति के दिन" = ' + R.attendance_warn_pct + '% से कम। <b>उपचारात्मक</b>: जिन पीरियड में VT ने "उपचारात्मक" चुना – सत्र की संख्या और हर बार VT द्वारा भरे गए छात्र (छात्र-बार; एक छात्र कई बार गिना जा सकता है)। इस ऐप में छात्रों के नाम नहीं हैं।</p>',
      '<p>Attendance % = Σ present ÷ Σ enrolled in held sessions. Low days = below ' + R.attendance_warn_pct + '%. <b>Remedial</b>: periods marked "Remedial" – number of sessions and the student count the VT entered each time (student-times; one student can be counted more than once). No student names in this app.</p>')],
    checkin: [L('VT अनुपालन', 'VT compliance'), L('<p><b>Check-in %</b> = selfie + GPS check-in वाले दिन ÷ अपेक्षित कार्य-दिवस (Admin कैलेंडर; चालू महीना अनुपात में; खाली महीना = सोम–शनि) – VT के पहले उपयोग से आज तक। <b>छूटे दिन</b> = पिछले 7 कार्य-दिवस (बैक-डेट अवधि ' + R.backdate_days + ' दिन छोड़कर) जिनमें कोई एंट्री नहीं। <b>देर से</b> = शाम ' + R.late_hour + ' बजे के बाद या पिछली तारीख की एंट्री। टिप्पणी पर ' + R.comment_overdue_days + ' दिन में जवाब नहीं = "समय निकल गया"।</p>',
      '<p><b>Check-in %</b> = days with a selfie + GPS check-in ÷ expected working days since the VT started – working days per month are set in the Admin app (current month pro-rata; a blank month counts Mon–Sat). <b>Missed days</b> = last 7 working days (after the ' + R.backdate_days + '-day back-date window) with no entry. <b>Late</b> = after ' + R.late_hour + ':00 or back-dated. No reply to a comment in ' + R.comment_overdue_days + ' days = overdue.</p>')],
    trend: [L('साप्ताहिक रुझान', 'Weekly trend'), L('<p>सप्ताह सोमवार से। घंटे = उस सप्ताह पढ़ाए थ्योरी + प्रैक्टिकल + उपचारात्मक। तय घंटे = हर कक्षा के पीरियड/सप्ताह × मिनट/पीरियड। उपस्थिति % = उपस्थित ÷ नामांकित।</p>', '<p>Weeks start Monday. Hours = theory + practical + remedial taught that week. Planned = periods/week × minutes/period of each class. Attendance % = present ÷ enrolled.</p>')],
    quality: [L('डेटा गुणवत्ता', 'Data quality'), L('<ul><li><b>दोहरी</b>: उसी कक्षा-तारीख की दूसरी एंट्री</li><li><b>देर से</b>: शाम ' + R.late_hour + ' के बाद/पिछली तारीख</li><li><b>Void</b>: VT ने रद्द की (कारण सहित)</li><li><b>GPS</b>: check-in सटीकता ' + R.gps_bad_m + ' मी. से खराब</li><li><b>Check-in समय</b>: ' + R.checkin_from + '–' + R.checkin_to + ' के बाहर</li><li><b>जल्दी पूर्ण</b>: LO पूर्ण पर घंटे ' + R.rush_pct + '% से कम</li><li><b>लंबा खिंचा</b>: घंटे ' + R.drag_pct + '% से अधिक</li><li><b>घंटे पूरे, स्थिति बाकी</b>: निर्धारित घंटे पूरे पर "पूरा" नहीं चुना</li><li><b>एंट्री नहीं</b>: ' + R.no_entry_days + '+ कार्य-दिवस से कोई एंट्री नहीं</li></ul>',
      '<ul><li><b>Duplicate</b>: second entry for the same class-date</li><li><b>Late</b>: after ' + R.late_hour + ':00 / back-dated</li><li><b>Void</b>: cancelled by the VT</li><li><b>GPS</b>: check-in accuracy worse than ' + R.gps_bad_m + ' m</li><li><b>Check-in time</b>: outside ' + R.checkin_from + '–' + R.checkin_to + '</li><li><b>Rushed</b> / <b>Dragging</b> LOs</li><li><b>Hours full, status pending</b></li><li><b>No entry</b> for ' + R.no_entry_days + '+ working days</li></ul>')],
    ranking: [L('रैंकिंग', 'Ranking'), L('<p>चुने गए स्तर पर सभी कक्षाएँ जोड़कर: कवरेज = Σ क्रेडिट ÷ Σ निर्धारित; Pace = Σ उपयोगी घंटे ÷ Σ अपेक्षित घंटे। कॉलम पर क्लिक कर क्रम बदलें।</p>', '<p>Classes summed at the chosen level: coverage = Σ credit ÷ Σ planned; pace = Σ useful hours ÷ Σ expected. Click a column to sort.</p>')],
    notheld: [L('सत्र न होने के कारण', 'Reasons not held'), L('<p>VT ने जिस दिन "कक्षा नहीं हुई" चुना, उसका कारण। Pace पर अवकाश का असर नहीं डाला जाता – पिछड़ने का कारण यहाँ अलग दिखता है।</p>', '<p>Reason given when the VT chose "not held". Pace is not adjusted for holidays – the reason for lagging shows here.</p>')]
  }[key] || [key, ''];
  modal('<h2>ⓘ ' + T[0] + '</h2><div class="infotxt small">' + T[1] + '</div><p class="tiny muted">' + L('सीमाएँ Admin App के मौजूदा नियमों से (संस्करण ', 'Thresholds from the current Admin app rules (version ') + fmtDT(Number(A.data.meta.rulesVer)) + ').</p><div class="btns"><button class="btn" onclick="closeModal()">' + L('ठीक है', 'OK') + '</button></div>');
}

/* ---------------- aggregation helpers ---------------- */
function agg(list) {
  var o = { n: list.length, P: sum(list, function (s) { return s.P; }), C: sum(list, function (s) { return s.C; }), useful: sum(list, function (s) { return s.useful; }), expected: sum(list, function (s) { return s.expected; }),
    thP: sum(list, function (s) { return s.thP; }), thU: sum(list, function (s) { return s.thU; }), prP: sum(list, function (s) { return s.prP; }), prU: sum(list, function (s) { return s.prU; }),
    v: sum(list, function (s) { return s.cnt.v; }), c: sum(list, function (s) { return s.cnt.c; }), g: sum(list, function (s) { return s.cnt.g; }), s: sum(list, function (s) { return s.cnt.s; }), nn: sum(list, function (s) { return s.cnt.n; }),
    held: sum(list, function (s) { return s.held; }), notHeld: sum(list, function (s) { return s.notHeld; }), present: sum(list, function (s) { return s.present; }), possible: sum(list, function (s) { return s.possible; }),
    remS: sum(list, function (s) { return s.remSessions; }), remN: sum(list, function (s) { return s.remStudents; }), lowDays: sum(list, function (s) { return s.lowDays; }), pendingN: sum(list, function (s) { return s.pendingN; }),
    enrolled: sum(list, function (s) { return s.enB + s.enG; }), girls: sum(list, function (s) { return s.enG; }), weekDone: sum(list, function (s) { return s.weekDone; }), weekPlan: sum(list, function (s) { return s.weekPlan; }) };
  o.cov = Math.round(pct(o.C, o.P)); o.pace = o.expected > 0 ? Math.round(o.useful / o.expected * 100) : null; o.status = paceStatus(o.pace); o.loTotal = o.v + o.c + o.g + o.s + o.nn;
  o.att = o.possible ? Math.round(pct(o.present, o.possible)) : null; o.prShare = o.thU + o.prU > 0 ? Math.round(o.prU / (o.thU + o.prU) * 100) : null;
  o.el = o.P > 0 ? r1(sum(list, function (s) { return s.P * s.el; }) / o.P) : 0;
  o.st = { ok: 0, slow: 0, behind: 0, na: 0 }; list.forEach(function (s) { o.st[s.status || 'na']++; });
  return o;
}
function groupBy(list, f) { var g = {}; list.forEach(function (s) { var k = f(s) || '—'; (g[k] = g[k] || []).push(s); }); return g; }
/* unit roll-up from LO rows [secId, loId, state, hours, progress %, why, theory h, practical h, sessions, last, flag, remedial h]; los[id] = [part, unit, unit name, no, LO, Hindi, planned, theory, practical] */
function unitsOf(sec) {
  var rows = A.data.loBySec[sec.id] || [], U = {}, keys = [];
  rows.forEach(function (r) {
    var l = A.data.los[r[1]]; if (!l) return; var k = l[0] + '-' + l[1];
    if (!U[k]) { U[k] = { part: l[0], u: l[1], name: l[2], ph: 0, credit: 0, th: 0, pr: 0, thU: 0, prU: 0, los: [], st: { v: 0, c: 0, g: 0, s: 0, n: 0 } }; keys.push(k); }
    var u = U[k]; u.ph += l[6]; u.credit += r[4] / 100 * l[6]; u.th += l[7]; u.pr += l[8]; u.thU += Math.min(r[6] || 0, l[7]); u.prU += Math.min(r[7] || 0, l[8]); u.los.push(r); u.st[r[2]]++;
  });
  return keys.map(function (k) {
    var u = U[k], n = u.los.length;
    u.pct = u.ph ? Math.round(u.credit / u.ph * 100) : 0; u.thPct = u.th > 0.05 ? Math.round(u.thU / u.th * 100) : null; u.prPct = u.pr > 0.05 ? Math.round(u.prU / u.pr * 100) : null;
    u.status = u.st.n === n ? 'n' : u.st.v === n ? 'v' : u.st.v + u.st.c === n ? 'c' : (u.st.g || u.st.c || u.st.v) ? 'g' : 's';
    return u;
  }).sort(function (a, b) { return a.part === b.part ? a.u - b.u : a.part < b.part ? -1 : 1; });
}
function loName(id) { var l = A.data.los[id]; return l ? l[0] + '-' + l[1] + '.' + l[3] + ' ' + (LANG === 'hi' && l[5] ? l[5] : l[4]) : id; }
function loShortName(id) { var l = A.data.los[id]; return l ? l[0] + '-' + l[1] + '.' + l[3] : id; }
function pctTxt(p) { return p === null || p === undefined ? '—' : p + '%'; }

/* ---------------- photos (check-in selfies) ---------------- */
function photoBox(id, label) { return '<div class="ph" data-photo="' + esc(id) + '">' + (A.photoCache[id] ? '<img src="' + A.photoCache[id] + '">' : '📷<br>' + esc(label || '') + '<br><span class="tiny">' + L('देखने हेतु क्लिक', 'click to view') + '</span>') + '</div>'; }
function bindPhotos(root) {
  $$('[data-photo]', root).forEach(function (el) {
    el.onclick = function () {
      var id = el.dataset.photo;
      if (A.photoCache[id]) return modal('<img src="' + A.photoCache[id] + '" style="width:100%;border-radius:8px"><div class="btns"><button class="btn" onclick="closeModal()">✕</button></div>', null, true);
      el.innerHTML = L('लोड…', 'Loading…');
      api('dashPhoto', { id: id }).then(function (r) { if (!r.ok) { el.textContent = '✕'; return fail(r); } A.photoCache[id] = r.src; el.innerHTML = '<img src="' + r.src + '">'; });
    };
  });
}

/* ---------------- start ---------------- */
window.addEventListener('DOMContentLoaded', function () {
  document.documentElement.lang = LANG;
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () {});
  if (!CFG || !/^https?:/.test(CFG.API_URL || '')) { $('#app').innerHTML = '<div class="splash">config.js में API_URL नहीं है – पहले Apps Script deploy करके URL डालें (START.md)।</div>'; return; }
  try { var s = JSON.parse(sessionStorage.getItem('vct_dash') || 'null'); if (s) { A.user = s.user; A.token = s.token; } } catch (e) {}
  if (A.user) load(); else viewLogin();
  window.addEventListener('hashchange', function () { var h = location.hash.slice(1); if (A.data && h && h !== A.page && PAGE_FN[h]) go(h); });
});
