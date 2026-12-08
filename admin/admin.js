/* VE Course Tracker – Admin App v2.0 (Super Admin only): overview, users, rules & term dates, lists, curriculum master,
 * complaint / suggestions, comments to VTs, change & login logs. Built from the Kaushal Pragati Admin app. */
'use strict';
var CFG = window.VCT_CONFIG;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var LANG = localStorage.getItem('vct_admin_lang') || 'hi';
function L(hi, en) { return LANG === 'en' ? (en || hi) : hi; }
function toast(m, ms) { var t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.add('hidden'); }, ms || 3000); }
function modal(html, mount) { $('#modalBox').innerHTML = html; $('#modal').classList.remove('hidden'); $('#modal').onclick = function (e) { if (e.target.id === 'modal') closeModal(); }; if (mount) mount($('#modalBox')); }
function closeModal() { $('#modal').classList.add('hidden'); $('#modalBox').innerHTML = ''; }
function opt(v, l, sel) { return '<option value="' + esc(v) + '"' + (String(sel) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>'; }
function fmtTs(ms) { var n = Number(ms); if (!n) return '—'; var d = new Date(n); return d.toLocaleString(L('hi-IN', 'en-IN'), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
function fmtIso(s) { if (!s) return '—'; var d = new Date(s); return isNaN(d) ? s : d.toLocaleString(L('hi-IN', 'en-IN'), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
var A = { user: null, token: null, page: 'overview' };
var ERR = { wrong: L('ID या पासवर्ड गलत है', 'Wrong ID or password'), forbidden: L('यह ऐप सिर्फ़ Super Admin के लिए है', 'This app is for the Super Admin only'), locked: L('बहुत बार गलत पासवर्ड – खाता कुछ मिनट के लिए बंद है', 'Too many wrong passwords – locked for a few minutes'), inactive: L('खाता निष्क्रिय है', 'Account inactive'),
  weak: L('पासवर्ड कमज़ोर (कम से कम 8 अक्षर, अक्षर व अंक)', 'Weak password (min 8, letters and digits)'), short: L('पासवर्ड छोटा है', 'Password too short'), uid: L('User ID गलत (3+ अक्षर, "-" नहीं)', 'Invalid User ID (3+ chars, no "-")'), password: L('नए यूज़र के लिए पासवर्ड दें', 'Give a password for a new user'),
  scope: L('ज़िला / VTP दायरा भरें', 'Enter district / VTP scope'), self: L('अपना Super Admin खाता बंद/बदला नहीं जा सकता', 'You cannot downgrade or disable your own account'), nocur: L('पाठ्यक्रम शीट अभी नहीं जुड़ी – data sheet में मेनू VE Tracker → पाठ्यक्रम शीट जोड़ें', 'Curriculum sheet not linked – use the menu VE Tracker → Set curriculum sheet'),
  hours: L('घंटे ऋण नहीं हो सकते', 'Hours cannot be negative') };
function api(action, body) {
  var p = Object.assign({ action: action }, body || {}); if (A.user) { p.auid = A.user.uid; p.atoken = A.token; }
  return fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify(p), headers: { 'Content-Type': 'text/plain;charset=utf-8' } }).then(function (r) { return r.json(); })
    .then(function (j) { if (j.error === 'auth' && action !== 'adminLogin') { logout(L('सत्र समाप्त – दोबारा लॉगिन करें', 'Session expired – log in again')); throw new Error('auth'); }
      if (j.ok && !READS.test(action) && action !== 'adminLogin') cacheClear();   // something changed – drop saved copies
      return j; });
}
function fail(r) { toast((r && (ERR[r.error] || r.message || r.error)) || L('नेटवर्क त्रुटि', 'Network error'), 5000); }
function render(html) { $('#main').innerHTML = html; }

/* ---------------- login ---------------- */
function viewLogin(msg) {
  $('#logoutBtn').classList.add('hidden');
  render('<div class="login-wrap"><div class="logo-mark" style="background:#5B1E6B">⚙</div><h1 class="center">' + L('VE कोर्स ट्रैकर – Admin', 'VE Course Tracker – Admin') + '</h1><p class="center small muted">' + L('सिर्फ़ Super Admin', 'Super Admin only') + '</p>' +
    (msg ? '<div class="alert err">' + esc(msg) + '</div>' : '') +
    '<div class="card"><label>User ID</label><input id="lU" autocomplete="username"><label>' + L('पासवर्ड', 'Password') + '</label><input id="lP" type="password" autocomplete="current-password"><button class="btn block" id="lGo" style="margin-top:12px">' + L('लॉगिन', 'Log in') + '</button></div></div>');
  $('#lP').onkeydown = function (e) { if (e.key === 'Enter') go(); }; $('#lGo').onclick = go;
  function go() {
    var b = $('#lGo'), pw0 = $('#lP').value; b.disabled = true;
    api('adminLogin', { uid: $('#lU').value.trim(), pw: pw0, app: 'admin' }).then(function (r) {
      b.disabled = false; if (!r.ok) return fail(r);
      A.user = r.user; A.token = r.token;
      var fin = function () { sessionStorage.setItem('vct_admin', JSON.stringify({ user: A.user, token: A.token })); shell(); };
      if (!r.mustChange) return fin();
      pwModal(pw0, true, fin);
    }).catch(function () { b.disabled = false; toast(L('नेटवर्क त्रुटि', 'Network error')); });
  }
}
function pwModal(oldPw, forced, done) {
  modal('<h2>🔑 ' + (forced ? L('नया पासवर्ड बनाएँ', 'Set a new password') : L('पासवर्ड बदलें', 'Change password')) + '</h2>' + (forced ? '<p class="small">' + L('पहली बार लॉगिन – आगे बढ़ने से पहले अपना पासवर्ड बनाएँ।', 'First login – choose your own password to continue.') + '</p>' : '<label>' + L('पुराना पासवर्ड', 'Old password') + '</label><input id="pO" type="password">') +
    '<label>' + L('नया पासवर्ड (कम से कम 8, अक्षर व अंक)', 'New password (min 8, letters + digits)') + '</label><input id="pN" type="password"><label>' + L('दोबारा', 'Repeat') + '</label><input id="pN2" type="password">' +
    '<div class="btns"><button class="btn ghost" id="pX">' + (forced ? L('लॉगआउट', 'Log out') : L('रद्द करें', 'Cancel')) + '</button><button class="btn" id="pOk">' + 'Submit' + '</button></div>', function (b) {
    $('#pX', b).onclick = function () { closeModal(); if (forced) logout(); };
    $('#pOk', b).onclick = function () {
      var n = $('#pN', b).value; if (n !== $('#pN2', b).value) return toast(L('दोनों पासवर्ड मेल नहीं खाते', 'Passwords do not match'));
      if (n.length < 8 || !/\d/.test(n) || !/[A-Za-z]/.test(n)) return toast(ERR.weak);
      api('adminChangePassword', { oldPw: forced ? oldPw : $('#pO', b).value, newPw: n }).then(function (x) { if (!x.ok) return fail(x); closeModal(); toast(L('पासवर्ड बदला ✓', 'Password changed ✓')); if (done) done(); });
    };
  });
  if (forced) $('#modal').onclick = null;
}
function logout(msg) { cacheClear(); sessionStorage.removeItem('vct_admin'); A.user = null; A.token = null; viewLogin(msg); }

/* ---- v2.1 browser cache: show the saved copy at once, fetch fresh in the background ("updating…"); any change clears it; logout clears it ---- */
var READS = /^(adminOverview|adminPreList|adminHealth|adminUsers|adminGetRules|adminGetLists|adminCurRoles|adminCurRole|adminCurVersions|adminTickets|adminLog|adminLoginLog|adminGetWorkdays|cmList|cmTargets)$/;
var CK = 'vcta_c_', FRESH = {};
function ckey(action, body) { return CK + (A.user ? A.user.uid : '') + '_' + action + '_' + JSON.stringify(body || {}); }
function cacheClear() { FRESH = {}; try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(CK) === 0) localStorage.removeItem(k); }); } catch (e) {} }
function upTag(on) { var t = $('#upTag'); if (!t) return; A.upN = Math.max(0, (A.upN || 0) + (on ? 1 : -1)); t.classList.toggle('hidden', !A.upN); }
function capi(action, body) {
  var k = ckey(action, body), saved = null, gen = A.gen;
  try { saved = localStorage.getItem(k); } catch (e) {}
  if (saved && FRESH[k] && Date.now() - FRESH[k] < 20000) return Promise.resolve(JSON.parse(saved));
  if (saved) upTag(true);
  var net = api(action, body).then(function (j) {
    FRESH[k] = Date.now();
    if (j && j.ok) { var str = JSON.stringify(j); try { localStorage.setItem(k, str); } catch (e) { cacheClear(); } if (saved && str !== saved && gen === A.gen) refreshPage(); }
    return j;
  }).finally(function () { if (saved) upTag(false); });
  if (saved) { net.catch(function () {}); return Promise.resolve(JSON.parse(saved)); }
  return net;
}
function refreshPage() {   // newer data came: redraw, unless the user is typing on this page or a window is open
  if (A.dirty || !$('#modal').classList.contains('hidden')) { toast(L('नया डेटा आया – पेज दोबारा खोलें', 'Newer data – reopen the page'), 4000); return; }
  clearTimeout(A._rf); A._rf = setTimeout(function () { var y = window.scrollY; go(A.page); setTimeout(function () { window.scrollTo(0, y); }, 50); }, 60);
}

/* ---------------- shell ---------------- */
var PAGES = [['overview', '▦', 'सारांश|Overview'], ['users', '👥', 'यूज़र|Users'], ['rules', '⚖', 'नियम व सत्र तिथियाँ|Rules & term dates'], ['workdays', '📅', 'कार्य-दिवस|Working days'], ['pre', '📋', 'प्रीलोड सूचियाँ|Preload lists'], ['lists', '☰', 'सूचियाँ|Lists'], ['curriculum', '📚', 'पाठ्यक्रम|Curriculum'],
  ['tickets', '📝', 'शिकायत / सुझाव|Complaint / Suggestions'], ['comments', '💬', 'टिप्पणियाँ|Comments'], ['logs', '🧾', 'लॉग|Logs']];
function LL(p) { p = p.split('|'); return L(p[0], p[1]); }
function shell() {
  $('#logoutBtn').classList.remove('hidden'); $('#who').textContent = A.user.name + ' · Super Admin';
  var h = location.hash.slice(1); if (PAGES.some(function (p) { return p[0] === h; })) A.page = h;
  render('<div class="anav" id="anav"></div><span id="upTag" class="uptag hidden">⟳ ' + L('अपडेट हो रहा है…', 'Updating…') + '</span><div id="page"></div>');
  $('#page').addEventListener('input', function () { A.dirty = true; });
  nav(); go(A.page);
}
function nav(counts) {
  counts = counts || A.counts || {};
  $('#anav').innerHTML = PAGES.map(function (p) { var n = p[0] === 'tickets' ? counts.ticketsOpen : p[0] === 'comments' ? counts.commentsOpen : 0; return '<button data-p="' + p[0] + '" class="' + (A.page === p[0] ? 'on' : '') + '">' + p[1] + ' ' + esc(LL(p[2])) + (n ? '<span class="cnt">' + n + '</span>' : '') + '</button>'; }).join('') +
    '<button id="bPw">🔑</button>';
  $$('#anav [data-p]').forEach(function (b) { b.onclick = function () { go(b.dataset.p); }; });
  $('#bPw').onclick = function () { pwModal('', false); };
}
function go(p) { A.page = p; A.gen = (A.gen || 0) + 1; A.dirty = false; location.hash = p; $$('#anav [data-p]').forEach(function (b) { b.classList.toggle('on', b.dataset.p === p); }); var pg = $('#page'); pg.innerHTML = '<div class="card muted">' + L('लोड हो रहा है…', 'Loading…') + '</div>'; PAGE[p](pg); }
var PAGE = {};

/* ---------------- overview + health ---------------- */
PAGE.overview = function (pg) {
  Promise.all([capi('adminOverview'), capi('adminHealth')]).then(function (r) {
    var o = r[0], h = r[1]; if (!o.ok) return fail(o); A.counts = o.counts; nav(o.counts);
    var c = o.counts, k = function (v, l, cls) { return '<div class="kpi ' + (cls || '') + '"><div class="v">' + v + '</div><div class="l">' + l + '</div></div>'; };
    pg.innerHTML = (!o.curSheet ? '<div class="alert err">⚠ ' + ERR.nocur + '</div>' : '') +
      '<div class="kv">' + k(c.vts, L('VT खाते', 'VT accounts')) + k(c.profiles, L('VT प्रोफ़ाइल', 'VT profiles'), 'blue') + k(c.sections, L('कक्षाएँ', 'Classes'), 'gold') + k(c.sessions, L('सत्र एंट्री', 'Session entries'), 'teal') + k(c.checkins, 'Check-in') +
      k(c.ticketsOpen + ' / ' + c.tickets, L('खुली शिकायत / कुल', 'Open complaints / total'), 'red') + k(c.commentsOpen + ' / ' + c.comments, L('खुली टिप्पणी / कुल', 'Open comments / total'), 'gold') + '</div>' +
      (o.preN === 0 ? '<div class="alert" style="margin-top:12px">📋 ' + L('VTP व स्कूल सूची अभी सर्वर पर नहीं है – फ़ोन ऐप के साथ आई सूची चला रहे हैं। "प्रीलोड सूचियाँ" पेज पर एक बार "ऐप वाली सूची सर्वर पर कॉपी करें" दबाएँ।', 'VTP and school lists are not on the server yet – phones use the list bundled with the app. On the "Preload lists" page press "Copy the app\'s list to the server" once.') + '</div>' : '') +
      notSetupCard(o.notSetup || []) +
      '<div class="card" style="margin-top:12px"><h2>' + L('स्थिति', 'Status') + '</h2><p class="small">' + L('अंतिम sync: ', 'Last sync: ') + esc(o.lastSync || '—') + '<br>' + L('डैशबोर्ड आँकड़े बने: ', 'Dashboard data built: ') + fmtTs(o.snapAt) + '<br>' +
      L('नियम संस्करण: ', 'Rules version: ') + fmtTs(o.rulesVer) + ' · ' + L('पाठ्यक्रम संस्करण: ', 'Curriculum version: ') + fmtTs(o.curVer) + (o.curSheet ? '<br><a href="' + esc(o.curSheet) + '" target="_blank" rel="noopener">📚 VCT Curriculum Master ↗</a>' : '') + '</p></div>' +
      (h.ok ? '<div class="card"><h2>' + L('सिस्टम स्वास्थ्य', 'System health') + '</h2><p class="small">' + L('शीट सेल: ', 'Sheet cells: ') + h.cells.toLocaleString() + ' / ' + h.cellLimit.toLocaleString() + ' (' + Math.round(h.cells / h.cellLimit * 100) + '%)<br>Drive: ' + Math.round(h.driveUsed / 1e6) + ' MB / ' + Math.round(h.driveLimit / 1e9) + ' GB<br>' +
        L('ट्रिगर: ', 'Triggers: ') + esc(h.triggers.join(', ') || '—') + '<br>' + L('पिछले 7 दिन की त्रुटियाँ: ', 'Errors in last 7 days: ') + h.errN + ' · ' + L('सर्वर संस्करण ', 'Server version ') + esc(h.appVersion) + ' · ' + esc(h.owner) + '</p>' +
        (h.errs.length ? '<div class="tw"><table class="tbl"><tr><th>' + L('समय', 'Time') + '</th><th>User</th><th>Action</th><th>' + L('त्रुटि', 'Error') + '</th></tr>' + h.errs.map(function (e) { return '<tr><td>' + e.map(esc).join('</td><td>') + '</td></tr>'; }).join('') + '</table></div>' : '') + '</div>' : '');
  }).catch(function () {});
};

/* ---------------- users ---------------- */
PAGE.users = function (pg) {
  capi('adminUsers').then(function (r) {
    if (!r.ok) return fail(r); A.users = r;
    var q = A.uq || '';
    pg.innerHTML = '<div class="card"><div class="row between"><h2 style="margin:0">' + L('VT खाते', 'VT accounts') + ' (' + r.vts.length + ')</h2><span><button class="btn teal sm" id="uAddVt">＋ VT</button> <button class="btn ghost sm" id="uBulk">⇪ ' + L('कई एक साथ', 'Bulk') + '</button></span></div>' +
      '<input id="uQ" placeholder="🔍 ' + L('खोजें', 'Search') + '" value="' + esc(q) + '" style="margin:8px 0"><div class="tw"><table class="tbl"><tr><th>User ID</th><th>' + L('नाम', 'Name') + '</th><th>' + L('मोबाइल', 'Mobile') + '</th><th>' + L('स्कूल / ज़िला / VTP', 'School / district / VTP') + '</th><th>' + L('अंतिम लॉगिन', 'Last login') + '</th><th>' + L('स्थिति', 'Status') + '</th><th></th></tr>' +
      r.vts.filter(function (v) { return !q || [v.uid, v.name, v.mobile, v.school, v.district, v.vtp].join(' ').toLowerCase().indexOf(q.toLowerCase()) >= 0; }).map(function (v) {
        return '<tr><td><b>' + esc(v.uid) + '</b></td><td>' + esc(v.name) + '</td><td>' + esc(v.mobile) + '</td><td class="small">' + esc(v.school) + '<br><span class="muted">' + esc(v.district) + ' · ' + esc(v.vtp) + '</span></td><td class="small">' + esc(v.lastLogin || '—') + '<br><span class="muted">' + v.devices + L(' फ़ोन', ' phone(s)') + '</span></td>' +
          '<td class="small">' + (v.active ? '✓ ' + L('सक्रिय', 'active') : '✕ ' + L('निष्क्रिय', 'inactive')) + (v.locked ? '<br>🔒 ' + L('लॉक', 'locked') : '') + (v.must ? '<br>' + L('पासवर्ड बदलना बाकी', 'must change pw') : '') + '</td><td><button class="btn ghost sm" data-ev="' + esc(v.uid) + '">✎</button></td></tr>';
      }).join('') + '</table></div></div>' +
      '<div class="card"><div class="row between"><h2 style="margin:0">' + L('डैशबोर्ड / Admin खाते', 'Dashboard / Admin accounts') + ' (' + r.admins.length + ')</h2><button class="btn teal sm" id="uAddAd">＋ ' + L('अधिकारी', 'Official') + '</button></div>' +
      '<p class="tiny muted">SuperAdmin = ' + L('सब कुछ + Admin ऐप', 'everything + Admin app') + ' · StateViewer = ' + L('पूरा राज्य, टिप्पणी लिख सकता है', 'whole state, can comment') + ' · DistrictViewer = ' + L('अपना ज़िला, सिर्फ़ पढ़ना', 'own district, read only') + ' · VTPViewer = ' + L('अपना VTP, सिर्फ़ पढ़ना', 'own VTP, read only') + '</p>' +
      '<div class="tw"><table class="tbl"><tr><th>User ID</th><th>' + L('नाम', 'Name') + '</th><th>' + L('भूमिका', 'Role') + '</th><th>' + L('दायरा', 'Scope') + '</th><th>' + L('अंतिम लॉगिन', 'Last login') + '</th><th>' + L('स्थिति', 'Status') + '</th><th></th></tr>' +
      r.admins.map(function (a) { return '<tr><td><b>' + esc(a.uid) + '</b></td><td>' + esc(a.name) + '</td><td>' + esc(a.role) + '</td><td>' + esc(a.scope) + '</td><td class="small">' + esc(a.lastLogin || '—') + (a.idleDays !== null && a.role !== 'SuperAdmin' && a.idleDays > a.dormantDays - 7 ? '<br><span style="color:var(--red)">' + a.idleDays + L(' दिन से उपयोग नहीं', ' days idle') + '</span>' : '') + '</td><td class="small">' + (a.active ? '✓' : '✕') + (a.locked ? ' 🔒' : '') + (a.must ? '<br>' + L('पासवर्ड बदलना बाकी', 'must change pw') : '') + '</td><td><button class="btn ghost sm" data-ea="' + esc(a.uid) + '">✎</button></td></tr>'; }).join('') + '</table></div></div>';
    $('#uQ').onchange = function () { A.uq = this.value; PAGE.users(pg); };
    $('#uAddVt').onclick = function () { userModal('vt', null); }; $('#uAddAd').onclick = function () { userModal('admin', null); }; $('#uBulk').onclick = bulkModal;
    $$('[data-ev]').forEach(function (b) { b.onclick = function () { userModal('vt', r.vts.filter(function (v) { return v.uid === b.dataset.ev; })[0]); }; });
    $$('[data-ea]').forEach(function (b) { b.onclick = function () { userModal('admin', r.admins.filter(function (v) { return v.uid === b.dataset.ea; })[0]); }; });
  });
};
function userModal(kind, u) {
  var isA = kind === 'admin', row = u || { active: true, role: 'StateViewer' };
  modal('<h2>' + (u ? L('बदलें: ', 'Edit: ') + esc(u.uid) : isA ? L('नया अधिकारी', 'New official') : L('नया VT', 'New VT')) + '</h2>' +
    '<label>User ID</label><input id="mU" value="' + esc(row.uid || '') + '"' + (u ? ' disabled' : '') + '><label>' + L('नाम', 'Name') + '</label><input id="mN" value="' + esc(row.name || '') + '"><label>' + L('मोबाइल', 'Mobile') + '</label><input id="mM" value="' + esc(row.mobile || '') + '" inputmode="numeric" maxlength="10">' +
    (isA ? '<label>Email</label><input id="mE" value="' + esc(row.email || '') + '"><label>' + L('भूमिका', 'Role') + '</label><select id="mR">' + A.users.roles.map(function (r) { return opt(r, r, row.role); }).join('') + '</select>' +
      '<label>' + L('दायरा (ज़िले का नाम / VTP का नाम – जैसा VT प्रोफ़ाइल में है)', 'Scope (district name / VTP name – as in VT profiles)') + '</label><input id="mS" value="' + esc(row.scope === 'ALL' ? '' : row.scope || '') + '">' : '') +
    '<label>' + (u ? L('नया पासवर्ड (खाली = वही रहेगा)', 'New password (blank = keep)') : L('पासवर्ड', 'Password')) + '</label><input id="mP" type="text" placeholder="' + (isA ? '8+' : '6+') + L(' अक्षर', ' chars') + '">' +
    '<label class="tick"><input type="checkbox" id="mA"' + (row.active !== false ? ' checked' : '') + '> ' + L('सक्रिय', 'Active') + '</label>' +
    (u ? '<div class="share-row">' + (u.locked ? '<button class="btn ghost sm" id="mUnl">🔓 ' + L('लॉक खोलें', 'Unlock') + '</button>' : '') + (!isA ? '<button class="btn ghost sm" id="mOut">⎋ ' + L('सभी फ़ोन से लॉगआउट', 'Log out all phones') + '</button>' : '') + '</div>' : '') +
    '<div class="btns"><button class="btn ghost" id="mX">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="mOk">' + 'Submit' + '</button></div>', function (b) {
    $('#mX', b).onclick = closeModal;
    var un = $('#mUnl', b); if (un) un.onclick = function () { api('adminUnlock', { kind: isA ? 'admin' : 'vt', uid2: u.uid }).then(function (r) { if (!r.ok) return fail(r); toast('✓'); closeModal(); go('users'); }); };
    var lo = $('#mOut', b); if (lo) lo.onclick = function () { api('adminVtLogoutAll', { uid2: u.uid }).then(function (r) { if (!r.ok) return fail(r); toast(L('सभी फ़ोन से लॉगआउट ✓ – फ़ोन का डेटा सुरक्षित', 'Logged out from all phones ✓ – phone data is kept')); closeModal(); go('users'); }); };
    $('#mOk', b).onclick = function () {
      var mob = $('#mM', b).value.trim(); if (mob && !/^[6-9]\d{9}$/.test(mob)) return toast(L('मोबाइल 10 अंक, 6-9 से शुरू', 'Mobile: 10 digits starting 6-9'));
      var r2 = { uid: $('#mU', b).value.trim(), name: $('#mN', b).value.trim(), mobile: mob, active: $('#mA', b).checked };
      if (isA) { r2.email = $('#mE', b).value.trim(); r2.role = $('#mR', b).value; r2.scope = $('#mS', b).value.trim(); }
      api('adminSaveUser', { kind: kind, row: r2, newPassword: $('#mP', b).value.trim() }).then(function (r) { if (!r.ok) return fail(r); toast(L('जमा ✓', 'Submitted ✓')); closeModal(); go('users'); });
    };
  });
}
function bulkModal() {
  modal('<h2>⇪ ' + L('कई यूज़र एक साथ', 'Many users at once') + '</h2><p class="small">' + L('Excel से कॉलम copy करके paste करें (Tab से अलग)। पासवर्ड खाली = अपने-आप बनेगा। सभी नए यूज़र पहली बार लॉगिन पर पासवर्ड बदलेंगे।', 'Copy columns from Excel and paste (tab separated). Blank password = generated. Every new user changes it at first login.') + '</p>' +
    '<label>VT: UserID · ' + L('नाम', 'Name') + ' · ' + L('मोबाइल', 'Mobile') + ' · ' + L('पासवर्ड (वैकल्पिक)', 'Password (optional)') + '</label><textarea id="bV" class="big" placeholder="VT_01\tRam Kumar\t9876543210"></textarea>' +
    '<label>' + L('अधिकारी', 'Officials') + ': UserID · ' + L('नाम', 'Name') + ' · ' + L('भूमिका', 'Role') + ' · ' + L('दायरा', 'Scope') + ' · ' + L('मोबाइल', 'Mobile') + ' · Email · ' + L('पासवर्ड', 'Password') + '</label><textarea id="bA" class="big" placeholder="deo_lko\tDEO Lucknow\tDistrictViewer\tLUCKNOW"></textarea>' +
    '<div id="bRes"></div><div class="btns"><button class="btn ghost" id="bX">' + L('बंद करें', 'Close') + '</button><button class="btn" id="bOk">' + L('जोड़ें', 'Add') + '</button></div>', function (b) {
    $('#bX', b).onclick = function () { closeModal(); go('users'); };
    $('#bOk', b).onclick = function () {
      var rows = function (t) { return t.split(/\r?\n/).map(function (l) { return l.split('\t').map(function (x) { return x.trim(); }); }).filter(function (r) { return r[0]; }); };
      var vts = rows($('#bV', b).value).map(function (r) { return { uid: r[0], name: r[1], mobile: r[2], password: r[3] }; });
      var ads = rows($('#bA', b).value).map(function (r) { return { uid: r[0], name: r[1], role: r[2], scope: r[3], mobile: r[4], email: r[5], password: r[6] }; });
      if (!vts.length && !ads.length) return toast(L('कुछ paste करें', 'Paste something'));
      api('adminBulkUsers', { vts: vts, admins: ads }).then(function (r) {
        if (!r.ok) return fail(r);
        var okR = r.results.filter(function (x) { return x.ok; });
        $('#bRes', b).innerHTML = '<div class="tw"><table class="tbl"><tr><th>User ID</th><th>' + L('परिणाम', 'Result') + '</th><th>' + L('पासवर्ड (अभी नोट करें)', 'Password (note now)') + '</th></tr>' + r.results.map(function (x) { return '<tr><td>' + esc(x.uid) + '</td><td>' + (x.ok ? '✓' : '✕ ' + esc(x.msg)) + '</td><td><code>' + esc(x.password || '') + '</code></td></tr>'; }).join('') + '</table></div>' +
          (okR.length ? '<button class="btn ghost sm" id="bCsv" style="margin-top:8px">⬇ ' + L('पासवर्ड सूची CSV', 'Password list CSV') + '</button>' : '');
        var cb = $('#bCsv', b); if (cb) cb.onclick = function () { var t = '﻿Kind,UserID,Name,Password\r\n' + okR.map(function (x) { return [x.kind, x.uid, x.name, x.password].join(','); }).join('\r\n'); var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = 'VCT_new_users.csv'; a.click(); };
      });
    };
  });
}

/* ---------------- rules (incl. state term dates) ---------------- */
PAGE.rules = function (pg) {
  capi('adminGetRules').then(function (r) {
    if (!r.ok) return fail(r);
    var groups = {}; r.defs.forEach(function (d) { (groups[d[5]] = groups[d[5]] || []).push(d); });
    var order = ['सत्र'].concat(Object.keys(groups).filter(function (g) { return g !== 'सत्र'; }));
    pg.innerHTML = '<div class="alert">' + L('Submit करते ही सभी VT के फ़ोन अगली बार इंटरनेट पर नए नियम ले लेते हैं; डैशबोर्ड अगली गणना में। हर बदलाव लॉग में दर्ज होता है।', 'Saved changes reach every VT phone on its next online open, and the dashboard on its next calculation. Every change is logged.') + '</div>' +
      order.map(function (g) {
        return '<div class="card"><h2>' + esc(g) + (g === 'सत्र' ? ' – ' + L('राज्य सत्र तिथियाँ (Pace के लिए)', 'state term dates (for pace)') : '') + '</h2>' + groups[g].map(function (d) {
          var v = r.values[d[0]], inp = d[2] === 'number' ? '<input type="number" data-k="' + d[0] + '" value="' + esc(v) + '" min="' + d[3] + '" max="' + d[4] + '">' : d[2] === 'bool' ? '<select data-k="' + d[0] + '">' + opt('true', L('हाँ', 'Yes'), String(v)) + opt('false', L('नहीं', 'No'), String(v)) + '</select>' : '<input data-k="' + d[0] + '" value="' + esc(v) + '"' + (/^term_/.test(d[0]) ? ' placeholder="MM-DD"' : /^checkin_/.test(d[0]) ? ' placeholder="HH:MM"' : '') + '>';
          return '<div class="rule" data-row="' + d[0] + '"><div><b class="small">' + esc(d[6]) + '</b>' + (d[7] ? '<div class="d">' + esc(d[7]) + '</div>' : '') + '</div>' + inp + '<div class="d def">' + L('डिफ़ॉल्ट: ', 'Default: ') + esc(d[1]) + '</div></div>';
        }).join('') + '</div>';
      }).join('') + '<div class="sticky-act"><button class="btn block" id="rSave">' + 'Submit' + '</button></div>';
    $$('[data-k]').forEach(function (i) { i.oninput = i.onchange = function () { i.closest('.rule').classList.toggle('changed', String(i.value) !== String(r.values[i.dataset.k])); }; });
    $('#rSave').onclick = function () {
      var vals = {}; $$('[data-k]').forEach(function (i) { if (String(i.value) !== String(r.values[i.dataset.k])) vals[i.dataset.k] = i.value === 'true' ? true : i.value === 'false' ? false : i.value; });
      if (!Object.keys(vals).length) return toast(L('कोई बदलाव नहीं', 'No changes'));
      api('adminSaveRules', { values: vals }).then(function (x) { if (!x.ok) return fail(x); toast(x.changed + L(' नियम बदले ✓', ' rules changed ✓')); go('rules'); });
    };
  });
};

/* ---------------- v2.2 VTs who have not finished setup ---------------- */
function notSetupCard(list) {
  if (!list.length) return '<div class="alert ok" style="margin-top:12px">✓ ' + L('सभी VT ने स्कूल और कक्षा जोड़ ली है', 'All VTs have added their school and classes') + '</div>';
  var id = 'ns' + Date.now();
  setTimeout(function () { var b = $('#' + id); if (b) b.onclick = function () { var t = '\ufeffUserID,Name,Mobile,Missing\r\n' + list.map(function (r) { return r.map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n'); var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = 'VCT_VTs_not_set_up.csv'; a.click(); }; }, 0);
  return '<div class="card" style="margin-top:12px"><div class="row between"><h2 style="margin:0">⏳ ' + L('सेटअप अधूरा – ', 'Setup not done – ') + list.length + ' VT</h2><button class="btn ghost sm" id="' + id + '">⬇ CSV</button></div>' +
    '<p class="tiny muted">' + L('Users tab के सक्रिय VT जिन्होंने अभी स्कूल या कक्षा नहीं जोड़ी।', 'Active VTs in the Users tab who have not added a school or class yet.') + '</p>' +
    '<div class="tw" style="max-height:260px;overflow:auto"><table class="tbl"><tr><th>User ID</th><th>' + L('नाम', 'Name') + '</th><th>' + L('मोबाइल', 'Mobile') + '</th><th>' + L('बाकी', 'Missing') + '</th></tr>' +
    list.map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td class="small">' + (r[3] === 'school' ? L('स्कूल + कक्षा', 'school + class') : L('कक्षा', 'class')) + '</td></tr>'; }).join('') + '</table></div></div>';
}

/* ---------------- v2.2 preload lists: VTP + schools (manual edit or Excel) ---------------- */
var PRE_DEF = {
  vtp: { name: 'VTP', cols: [['name', 'VTP Name', 'VTP का नाम']], key: function (r) { return String(r.name).trim().toLowerCase(); }, file: '../data/vtps.json', fromFile: function (d) { return d.map(function (x) { return { name: x }; }); } },
  school: { name: L('स्कूल', 'Schools'), cols: [['udise', 'UDISE', 'UDISE'], ['name', 'School Name', 'स्कूल का नाम'], ['district', 'District', 'ज़िला'], ['block', 'Block', 'ब्लॉक']], key: function (r) { return String(r.udise).trim().replace(/^0+/, ''); }, file: '../data/schools.json', fromFile: function (d) { return d.map(function (x) { return { udise: x[0], name: x[1], district: x[2], block: x[3] || '' }; }); } }
};
function preCheck(kind, o) {
  if (kind === 'vtp') return o.name && o.name.length >= 2 ? '' : L('VTP नाम', 'VTP name');
  if (!/^\d{10,11}$/.test(o.udise)) return L('UDISE 10–11 अंक का हो', 'UDISE must be 10–11 digits');
  if (!o.name || o.name.length < 3) return L('स्कूल का नाम', 'School name');
  if (!o.district) return L('ज़िला', 'District');
  return '';
}
function preClean(kind, x) { var o = {}; PRE_DEF[kind].cols.forEach(function (c) { o[c[0]] = String(x[c[0]] === undefined || x[c[0]] === null ? '' : x[c[0]]).replace(/^'/, '').replace(/\s+/g, ' ').trim(); }); if (kind === 'school') o.district = o.district.toUpperCase(); return o; }
function needXlsx() { if (window.XLSX) return Promise.resolve(); return new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; sc.onload = ok; sc.onerror = function () { no(new Error('xlsx')); }; document.head.appendChild(sc); }); }
function saveBook(name, sheets) { needXlsx().then(function () { var wb = XLSX.utils.book_new(); sheets.forEach(function (s) { var ws = XLSX.utils.aoa_to_sheet(s[1]); ws['!cols'] = s[1][0].map(function () { return { wch: 28 }; }); XLSX.utils.book_append_sheet(wb, ws, s[0]); }); XLSX.writeFile(wb, name); }).catch(function () { toast(L('Excel लाइब्रेरी नहीं खुली – इंटरनेट जाँचें', 'Could not load the Excel library – check internet'), 4000); }); }
PAGE.pre = function (pg) {
  var kind = A.preKind || 'school', D = PRE_DEF[kind];
  capi('adminPreList', { kind: kind }).then(function (r) {
    if (!r.ok) return fail(r);
    var rows = r.rows, used = r.used || {}, q = A.preQ || '', show = A.preShow || 'active', dist = A.preDist || '';
    var dists = {}; if (kind === 'school') rows.forEach(function (x) { dists[x.district] = 1; });
    var match = rows.filter(function (x) { return (show === 'all' || (show === 'active') === x.active) && (!dist || x.district === dist) && (!q || D.cols.map(function (c) { return x[c[0]]; }).join(' ').toLowerCase().indexOf(q.toLowerCase()) >= 0); });
    var act = rows.filter(function (x) { return x.active; }).length;
    pg.innerHTML = '<div class="alert">' + L('यहाँ बदली VTP और स्कूल सूची VT ऐप में अगली sync पर पहुँचती है (नए VT के सेटअप और प्रोफ़ाइल बदलने में)। निष्क्रिय करने पर पहले से जुड़े VT का डेटा नहीं बदलता। जॉब रोल / सेक्टर "पाठ्यक्रम" पेज से आते हैं।', 'VTP and school lists changed here reach the VT app at its next sync (for new setups and profile changes). Deactivating does not change VTs already linked. Job roles / sectors come from the "Curriculum" page.') + '</div>' +
      '<div class="card"><div class="row between" style="flex-wrap:wrap;gap:6px"><span class="seg" id="pKind"><button type="button" data-v="school" class="' + (kind === 'school' ? 'on' : '') + '">🏫 ' + L('स्कूल', 'Schools') + '</button><button type="button" data-v="vtp" class="' + (kind === 'vtp' ? 'on' : '') + '">🏢 VTP</button></span>' +
      '<span><button class="btn teal sm" id="pAdd">＋ ' + L('जोड़ें', 'Add') + '</button> <button class="btn ghost sm" id="pUp">⇪ ' + L('Excel अपलोड', 'Upload Excel') + '</button> <button class="btn ghost sm" id="pBlank">⬇ ' + L('खाली फ़ॉर्मेट', 'Blank format') + '</button> <button class="btn ghost sm" id="pAll">⬇ ' + L('पूरी सूची', 'Full list') + '</button></span></div>' +
      (rows.length ? '' : '<div class="alert err" style="margin-top:8px">' + L('सर्वर पर यह सूची खाली है – फ़ोन अभी ऐप के साथ आई सूची चला रहे हैं।', 'This list is empty on the server – phones use the list bundled with the app.') + ' <button class="btn sm" id="pSeed">' + L('ऐप वाली सूची सर्वर पर कॉपी करें', 'Copy the app\'s list to the server') + '</button></div>') +
      '<p class="small">' + L('कुल ', 'Total ') + rows.length + ' · ' + L('सक्रिय ', 'active ') + act + ' · ' + L('निष्क्रिय ', 'inactive ') + (rows.length - act) + (r.version ? ' · ' + L('संस्करण ', 'version ') + fmtTs(r.version) : '') + '</p>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap"><input id="pQ" placeholder="🔍 ' + L('खोजें (UDISE, नाम, ज़िला…)', 'Search (UDISE, name, district…)') + '" value="' + esc(q) + '" style="flex:1;min-width:200px">' +
      (kind === 'school' ? '<select id="pDist" style="max-width:200px"><option value="">' + L('सभी ज़िले', 'All districts') + '</option>' + Object.keys(dists).sort().map(function (d) { return '<option' + (d === dist ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select>' : '') +
      '<select id="pShow" style="max-width:150px"><option value="active"' + (show === 'active' ? ' selected' : '') + '>' + L('सक्रिय', 'Active') + '</option><option value="inactive"' + (show === 'inactive' ? ' selected' : '') + '>' + L('निष्क्रिय', 'Inactive') + '</option><option value="all"' + (show === 'all' ? ' selected' : '') + '>' + L('सभी', 'All') + '</option></select></div>' +
      '<div class="tw" style="margin-top:8px"><table class="tbl"><tr>' + D.cols.map(function (c) { return '<th>' + esc(L(c[2], c[1])) + '</th>'; }).join('') + '<th>' + L('VT', 'VTs') + '</th><th>' + L('स्थिति', 'Status') + '</th><th></th></tr>' +
      match.slice(0, 300).map(function (x) { var k = D.key(x), u = used[k] || [];
        return '<tr>' + D.cols.map(function (c) { return '<td' + (c[0] === 'udise' ? ' class="small"' : '') + '>' + esc(x[c[0]]) + '</td>'; }).join('') + '<td class="small">' + (u.length ? u.length : '') + '</td><td class="small">' + (x.active ? '✓ ' + L('सक्रिय', 'active') : '✕ ' + L('निष्क्रिय', 'inactive')) + '</td>' +
          '<td style="white-space:nowrap"><button class="btn ghost sm" data-ed="' + esc(k) + '">✎</button> <button class="btn ' + (x.active ? 'red' : 'teal') + ' sm" data-tg="' + esc(k) + '">' + (x.active ? L('निष्क्रिय करें', 'Deactivate') : L('सक्रिय करें', 'Activate')) + '</button></td></tr>'; }).join('') +
      '</table></div>' + (match.length > 300 ? '<p class="tiny muted">' + L('पहले 300 दिखाए – खोज से छाँटें', 'First 300 shown – narrow with search') + ' (' + match.length + ')</p>' : '') + '</div>';
    var byKey = {}; rows.forEach(function (x) { byKey[D.key(x)] = x; });
    $$('#pKind button').forEach(function (b) { b.onclick = function () { A.preKind = b.dataset.v; A.preQ = ''; A.preDist = ''; go('pre'); }; });
    var qi = $('#pQ'); qi.oninput = function () { clearTimeout(A._pq); A._pq = setTimeout(function () { A.preQ = qi.value; A.dirty = false; go('pre'); setTimeout(function () { var n = $('#pQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 30); }, 400); };
    if ($('#pDist')) $('#pDist').onchange = function () { A.preDist = this.value; go('pre'); };
    $('#pShow').onchange = function () { A.preShow = this.value; go('pre'); };
    $('#pAdd').onclick = function () { preEdit(kind, null, used); };
    $$('[data-ed]').forEach(function (b) { b.onclick = function () { preEdit(kind, byKey[b.dataset.ed], used); }; });
    $$('[data-tg]').forEach(function (b) { b.onclick = function () { preToggle(kind, byKey[b.dataset.tg], used[b.dataset.tg] || []); }; });
    $('#pBlank').onclick = function () {
      saveBook('VCT_' + (kind === 'vtp' ? 'VTP' : 'School') + '_list_format.xlsx', [[kind === 'vtp' ? 'VTP' : 'Schools', [D.cols.map(function (c) { return c[1]; })]],
        [L('निर्देश', 'Instructions'), [[L('निर्देश', 'Instructions')], [L('पहली शीट की पहली पंक्ति (कॉलम नाम) न बदलें।', 'Do not change the first row (column names) of the first sheet.')], [kind === 'vtp' ? L('हर पंक्ति में एक VTP का पूरा नाम।', 'One full VTP name per row.') : L('UDISE 10–11 अंक; ज़िला UDISE सूची जैसा; ब्लॉक वैकल्पिक।', 'UDISE 10–11 digits; district as in UDISE; block optional.')], [L('जो पंक्ति सूची में पहले से है (वही UDISE / नाम) वह बदल जाएगी; नई जुड़ जाएगी। अपलोड से कुछ हटता नहीं – हटाने के लिए "निष्क्रिय करें"।', 'Rows already in the list (same UDISE / name) are updated; new ones are added. Upload never removes – use "Deactivate".')]]]]);
    };
    $('#pAll').onclick = function () { saveBook('VCT_' + (kind === 'vtp' ? 'VTP' : 'School') + '_list.xlsx', [[kind === 'vtp' ? 'VTP' : 'Schools', [D.cols.map(function (c) { return c[1]; }).concat(['Active'])].concat(rows.map(function (x) { return D.cols.map(function (c) { return x[c[0]]; }).concat([x.active ? 'Yes' : 'No']); }))]]); };
    $('#pUp').onclick = function () { preUpload(kind, rows); };
    var seed = $('#pSeed'); if (seed) seed.onclick = function () {
      seed.disabled = true; fetch(D.file, { cache: 'no-cache' }).then(function (x) { return x.json(); }).then(function (d) {
        return api('adminPreBulk', { kind: kind, rows: D.fromFile(d), skipBad: true });
      }).then(function (x) { if (!x.ok) return fail(x); toast(L('कॉपी ✓ ', 'Copied ✓ ') + x.add + (x.skipped ? ' · ' + L('छोड़ी ', 'skipped ') + x.skipped : ''), 5000); go('pre'); }).catch(function () { seed.disabled = false; toast(L('ऐप वाली सूची नहीं खुली', 'Could not read the app list'), 4000); });
    };
  });
};
function preEdit(kind, x, used) {
  var D = PRE_DEF[kind];
  modal('<h2>' + (x ? L('बदलें', 'Edit') : L('जोड़ें', 'Add')) + ' – ' + esc(D.name) + '</h2>' + D.cols.map(function (c) { return '<label>' + esc(L(c[2], c[1])) + (c[0] === 'block' ? '' : ' <span class="req">*</span>') + '</label><input id="pe_' + c[0] + '" value="' + esc(x ? x[c[0]] : '') + '"' + (c[0] === 'udise' ? ' inputmode="numeric" maxlength="11"' : '') + '>'; }).join('') +
    (x && (used[D.key(x)] || []).length ? '<p class="small muted">' + L('इससे जुड़े VT: ', 'VTs linked: ') + esc((used[D.key(x)] || []).join(', ')) + '<br>' + L('नाम बदलने से उनकी प्रोफ़ाइल अपने-आप नहीं बदलती।', 'Changing the name does not change their profiles automatically.') + '</p>' : '') +
    '<div class="row" style="gap:8px;margin-top:12px"><button class="btn ghost" id="peNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="peOk">Submit</button></div>');
  $('#peNo').onclick = closeModal;
  $('#peOk').onclick = function () {
    var o = {}; D.cols.forEach(function (c) { o[c[0]] = $('#pe_' + c[0]).value; }); o = preClean(kind, o);
    var err = preCheck(kind, o); if (err) return toast(err, 4000);
    api('adminPreSave', { kind: kind, row: o, origKey: x ? D.key(x) : '' }).then(function (r) { if (!r.ok) return fail(r); closeModal(); toast(L('जमा ✓', 'Submitted ✓')); go('pre'); });
  };
}
function preToggle(kind, x, users) {
  var D = PRE_DEF[kind], on = !x.active, send = function () { api('adminPreSave', { kind: kind, row: x, origKey: D.key(x), active: on }).then(function (r) { if (!r.ok) return fail(r); closeModal(); toast(L('जमा ✓', 'Submitted ✓')); go('pre'); }); };
  if (on || !users.length) return send();
  modal('<h2>⚠ ' + L('पहले से इस्तेमाल में', 'Already in use') + '</h2><p><b>' + esc(x.name) + '</b> ' + L('इन ', 'is used by these ') + users.length + L(' VT की प्रोफ़ाइल में है:', ' VT profile(s):') + '</p><div class="small" style="max-height:220px;overflow:auto;background:var(--pearl);padding:8px;border-radius:8px">' + users.map(esc).join('<br>') + '</div>' +
    '<p class="small">' + L('निष्क्रिय करने पर इनका डेटा और प्रोफ़ाइल वैसे ही रहेंगे; यह सिर्फ़ नए सेटअप की सूची से हटेगा।', 'Deactivating keeps their data and profiles; it only leaves the list for new setups.') + '</p>' +
    '<div class="row" style="gap:8px"><button class="btn ghost" id="tgNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn red" id="tgOk">' + L('फिर भी निष्क्रिय करें', 'Deactivate anyway') + '</button></div>');
  $('#tgNo').onclick = closeModal; $('#tgOk').onclick = send;
}
function preUpload(kind, rows) {
  var D = PRE_DEF[kind], inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xls,.csv';
  inp.onchange = function () {
    var f = inp.files[0]; if (!f) return;
    needXlsx().then(function () { return f.arrayBuffer(); }).then(function (buf) {
      var wb = XLSX.read(buf, { type: 'array' }), aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false });
      var head = (aoa[0] || []).map(function (h) { return String(h).trim().toLowerCase(); }), idx = {};
      D.cols.forEach(function (c) { idx[c[0]] = head.indexOf(c[1].toLowerCase()); if (idx[c[0]] < 0) idx[c[0]] = head.findIndex(function (h) { return h.indexOf(c[0] === 'name' && kind === 'school' ? 'school' : c[0] === 'name' ? 'vtp' : c[0]) >= 0; }); });
      var miss = D.cols.filter(function (c) { return c[0] !== 'block' && idx[c[0]] < 0; }); if (miss.length) return toast(L('कॉलम नहीं मिला: ', 'Column not found: ') + miss.map(function (c) { return c[1]; }).join(', ') + L(' – खाली फ़ॉर्मेट इस्तेमाल करें', ' – use the blank format'), 6000);
      var byKey = {}; rows.forEach(function (x) { byKey[D.key(x)] = x; });
      var list = [], add = 0, upd = 0, same = 0, bad = [], seen = {};
      aoa.slice(1).forEach(function (r, i) {
        if (!r.some(function (v) { return String(v).trim(); })) return;
        var o = {}; D.cols.forEach(function (c) { o[c[0]] = idx[c[0]] >= 0 ? r[idx[c[0]]] : ''; }); o = preClean(kind, o);
        var err = preCheck(kind, o), k = D.key(o); if (!err && seen[k]) err = L('फ़ाइल में दोहराया', 'Repeated in file'); seen[k] = 1;
        if (err) return bad.push([i + 2, err, D.cols.map(function (c) { return o[c[0]]; }).join(' · ')]);
        var ex = byKey[k]; if (!ex) add++; else if (D.cols.some(function (c) { return String(ex[c[0]]) !== String(o[c[0]]); }) || !ex.active) upd++; else same++;
        list.push(o);
      });
      modal('<h2>⇪ ' + L('अपलोड की जाँच', 'Upload preview') + ' – ' + esc(D.name) + '</h2><p class="small">' + esc(f.name) + '</p>' +
        '<div class="kv"><div class="kpi"><div class="v">' + add + '</div><div class="l">' + L('नई', 'New') + '</div></div><div class="kpi gold"><div class="v">' + upd + '</div><div class="l">' + L('बदलेंगी', 'Will change') + '</div></div><div class="kpi blue"><div class="v">' + same + '</div><div class="l">' + L('पहले जैसी', 'Unchanged') + '</div></div><div class="kpi red"><div class="v">' + bad.length + '</div><div class="l">' + L('त्रुटि (छोड़ी जाएँगी)', 'Errors (skipped)') + '</div></div></div>' +
        (bad.length ? '<div class="tw" style="max-height:200px;overflow:auto;margin-top:8px"><table class="tbl"><tr><th>' + L('पंक्ति', 'Row') + '</th><th>' + L('त्रुटि', 'Error') + '</th><th>' + L('डेटा', 'Data') + '</th></tr>' + bad.slice(0, 200).map(function (b) { return '<tr><td>' + b[0] + '</td><td class="small">' + esc(b[1]) + '</td><td class="small">' + esc(b[2]) + '</td></tr>'; }).join('') + '</table></div>' : '') +
        '<p class="small muted">' + L('अपलोड से कोई पंक्ति हटती नहीं।', 'Upload never removes a row.') + '</p><div class="row" style="gap:8px"><button class="btn ghost" id="upNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="upOk"' + (add + upd ? '' : ' disabled') + '>Submit (' + (add + upd) + ')</button></div>');
      $('#upNo').onclick = closeModal;
      $('#upOk').onclick = function () { this.disabled = true; api('adminPreBulk', { kind: kind, rows: list, skipBad: true }).then(function (x) { if (!x.ok) return fail(x); closeModal(); toast(L('जमा ✓ नई ', 'Submitted ✓ new ') + x.add + L(', बदली ', ', changed ') + x.upd, 5000); go('pre'); }); };
    }).catch(function () { toast(L('फ़ाइल नहीं पढ़ी जा सकी', 'Could not read the file'), 4000); });
  };
  inp.click();
}

/* ---------------- v2.1 working days per month ---------------- */
var MONTHS = ['जनवरी|January', 'फ़रवरी|February', 'मार्च|March', 'अप्रैल|April', 'मई|May', 'जून|June', 'जुलाई|July', 'अगस्त|August', 'सितंबर|September', 'अक्टूबर|October', 'नवंबर|November', 'दिसंबर|December'];
PAGE.workdays = function (pg) {
  var y = A.wdYear || new Date().getFullYear();
  capi('adminGetWorkdays', { year: y }).then(function (r) {
    if (!r.ok) return fail(r);
    var mon = function (i) { var d = new Date(y, i + 1, 0).getDate(); return '<div class="rule"><div><b class="small">' + esc(LL(MONTHS[i])) + ' ' + y + '</b><div class="d">' + d + L(' दिन', ' days') + '</div></div><input type="number" data-m="' + i + '" min="0" max="' + d + '" value="' + esc(r.months[i]) + '" placeholder="' + L('सोम–शनि', 'Mon–Sat') + '"><div class="d def"></div></div>'; };
    pg.innerHTML = '<div class="alert">' + L('हर महीने के कार्य-दिवस भरें (अवकाश, परीक्षा आदि घटाकर)। VT ऐप और डैशबोर्ड Check-in % और छूटे दिन इसी से गिनते हैं; चालू महीने में अब तक के दिनों के अनुपात में (जैसे 22 दिन, 4 तारीख → 22 × 4/31 ≈ 3)। खाली महीना = सोम–शनि गिने जाते हैं।', 'Enter working days for each month (after holidays, exams etc.). The VT app and dashboard use them for check-in % and missed days; the current month counts pro-rata (e.g. 22 days on the 4th → 22 × 4/31 ≈ 3). Blank month = Mon–Sat are counted.') + '</div>' +
      '<div class="card"><div class="row between"><h2 style="margin:0">' + L('कार्य-दिवस', 'Working days') + '</h2><span><button class="btn ghost sm" id="wPrev">‹ ' + (y - 1) + '</button> <b>' + y + '</b> <button class="btn ghost sm" id="wNext">' + (y + 1) + ' ›</button></span></div>' +
      '<div style="margin-top:8px">' + MONTHS.map(function (m, i) { return mon(i); }).join('') + '</div><p class="small" id="wTot"></p></div>' +
      '<div class="sticky-act"><button class="btn block" id="wSave">Submit</button></div>';
    var tot = function () { var t = 0; $$('[data-m]').forEach(function (i) { t += Number(i.value) || 0; }); $('#wTot').textContent = L('साल के कुल कार्य-दिवस (भरे गए महीने): ', 'Total working days (filled months): ') + t; };
    $$('[data-m]').forEach(function (i) { i.oninput = function () { i.closest('.rule').classList.toggle('changed', String(i.value) !== String(r.months[i.dataset.m])); tot(); }; }); tot();
    $('#wPrev').onclick = function () { A.wdYear = y - 1; go('workdays'); }; $('#wNext').onclick = function () { A.wdYear = y + 1; go('workdays'); };
    $('#wSave').onclick = function () {
      var ms = $$('[data-m]').map(function (i) { return i.value === '' ? '' : Number(i.value); }), bad = ms.some(function (v, i) { return v !== '' && (v < 0 || v > new Date(y, i + 1, 0).getDate()); });
      if (bad) return toast(L('दिन 0 से महीने के दिनों तक हों', 'Days must be 0 up to the days in the month'), 4000);
      api('adminSaveWorkdays', { year: y, months: ms }).then(function (x) { if (!x.ok) return fail(x); toast(L('जमा ✓ – फ़ोन अगली sync पर ले लेंगे', 'Submitted ✓ – phones take it at next sync')); go('workdays'); });
    };
  });
};

/* ---------------- lists ---------------- */
PAGE.lists = function (pg) {
  capi('adminGetLists').then(function (r) {
    if (!r.ok) return fail(r);
    pg.innerHTML = Object.keys(r.names).map(function (n) {
      return '<div class="card" data-list="' + n + '"><h2>' + esc(r.names[n]) + '</h2><div class="tw"><table class="tbl"><tr><th>Code</th><th>हिंदी</th><th>English</th><th>' + L('सक्रिय', 'Active') + '</th></tr>' +
        (r.lists[n] || []).map(function (x) { return '<tr><td><input value="' + esc(x.code) + '" data-c disabled></td><td><input value="' + esc(x.hi) + '" data-h></td><td><input value="' + esc(x.en) + '" data-e></td><td><input type="checkbox" data-a' + (x.active ? ' checked' : '') + ' style="width:auto;min-height:0"></td></tr>'; }).join('') +
        '</table></div><div class="share-row"><button class="btn ghost sm" data-addrow>＋ ' + L('पंक्ति', 'Row') + '</button><button class="btn sm" data-save>' + 'Submit' + '</button></div></div>';
    }).join('') + '<p class="tiny muted">' + L('Code सहेजने के बाद नहीं बदलता (पुरानी एंट्री उसी से जुड़ी रहती हैं); हटाने के बजाय "सक्रिय" हटाएँ।', 'A code cannot change after saving (old entries use it); untick "Active" instead of deleting.') + '</p>';
    $$('[data-list]').forEach(function (c) {
      $('[data-addrow]', c).onclick = function () { $('table', c).insertAdjacentHTML('beforeend', '<tr><td><input data-c placeholder="Code"></td><td><input data-h></td><td><input data-e></td><td><input type="checkbox" data-a checked style="width:auto;min-height:0"></td></tr>'); };
      $('[data-save]', c).onclick = function () {
        var items = $$('tr', c).slice(1).map(function (tr) { return { code: $('[data-c]', tr).value.trim(), hi: $('[data-h]', tr).value.trim(), en: $('[data-e]', tr).value.trim(), active: $('[data-a]', tr).checked }; }).filter(function (x) { return x.code && x.hi; });
        api('adminSaveList', { list: c.dataset.list, items: items }).then(function (x) { if (!x.ok) return fail(x); toast(L('जमा ✓', 'Submitted ✓')); go('lists'); });
      };
    });
  });
};

/* ---------------- curriculum master ---------------- */
PAGE.curriculum = function (pg) {
  capi('adminCurRoles').then(function (r) {
    if (!r.ok) { pg.innerHTML = '<div class="card alert err">' + esc(ERR[r.error] || r.error) + '</div>'; return; }
    A.roles = r.jobroles; var code = A.curCode || r.jobroles[0].code;
    pg.innerHTML = '<div class="card"><div class="row between" style="flex-wrap:wrap;gap:8px"><select id="cRole" style="max-width:420px">' + r.jobroles.map(function (j) { return opt(j.code, j.name + ' (' + j.code + ') · ' + j.los + ' LO' + (j.active ? '' : ' · ✕'), code); }).join('') + '</select>' +
      '<span><a class="btn ghost sm" href="' + esc(r.sheet) + '" target="_blank" rel="noopener">📄 ' + L('शीट खोलें', 'Open sheet') + ' ↗</a> <button class="btn ghost sm" id="cVer">🕘 ' + L('संस्करण', 'Versions') + '</button> <button class="btn ghost sm" id="cRoleEd">✎ ' + L('जॉब रोल', 'Job role') + '</button> <button class="btn teal sm" id="cNewLo">＋ LO</button></span></div>' +
      '<p class="tiny muted">' + L('संस्करण: ', 'Version: ') + fmtTs(r.version) + ' · ' + L('LO_ID बदला नहीं जा सकता। बदलाव के बाद फ़ोन अगली बार इंटरनेट पर नया पाठ्यक्रम लेते हैं। दिन के पहले बदलाव से पहले पूरी शीट की कॉपी अपने-आप बनती है।', 'LO_ID is locked. Phones fetch the new curriculum on their next online open. A full copy is saved automatically before the first change of the day.') + '</p></div><div id="cBody"></div>';
    $('#cRole').onchange = function () { A.curCode = this.value; loadRole(this.value); };
    $('#cVer').onclick = versionsModal;
    $('#cRoleEd').onclick = function () { roleModal(A.roles.filter(function (j) { return j.code === $('#cRole').value; })[0]); };
    $('#cNewLo').onclick = function () { loModal(null, $('#cRole').value); };
    loadRole(code);
  });
};
function loadRole(code) {
  var box = $('#cBody'); box.innerHTML = '<div class="card muted">' + L('लोड हो रहा है…', 'Loading…') + '</div>';
  capi('adminCurRole', { code: code }).then(function (r) {
    if (!r.ok || !r.cur) { box.innerHTML = '<div class="card">—</div>'; return; }
    A.cur = r.cur; var cls = A.curCls || '', q = A.curQ || '';
    var classes = {}; r.cur.los.forEach(function (l) { classes[l.c] = 1; });
    var list = r.cur.los.filter(function (l) { return (!cls || String(l.c) === String(cls)) && (!q || (l.id + ' ' + l.s + ' ' + l.h + ' ' + l.un).toLowerCase().indexOf(q.toLowerCase()) >= 0); });
    var bad = r.cur.los.filter(function (l) { return l.ph < 0 || l.th < 0 || l.prh < 0 || (l.th + l.prh > 0 && Math.abs(l.th + l.prh - l.ph) > 0.05); });
    box.innerHTML = '<div class="card"><div class="row" style="gap:8px;flex-wrap:wrap"><select id="cCls" style="max-width:160px"><option value="">' + L('सभी कक्षाएँ', 'All classes') + '</option>' + Object.keys(classes).map(function (c) { return opt(c, L('कक्षा ', 'Class ') + c, cls); }).join('') + '</select><input id="cQ" placeholder="🔍 LO" value="' + esc(q) + '" style="max-width:260px"><span class="small muted">' + list.length + ' LO</span></div>' +
      (bad.length ? '<div class="alert" style="margin-top:8px">⚠ ' + L('डेटा जाँच – इन LO के घंटे ऋण हैं या थ्योरी + प्रैक्टिकल ≠ कुल: ', 'Data check – these LOs have negative hours or theory + practical ≠ total: ') + bad.map(function (l) { return '<a href="#" data-lo="' + esc(l.id) + '">' + esc(l.id) + '</a> (' + l.ph + '/' + l.th + '/' + l.prh + ')'; }).join(', ') + '<br><span class="tiny">' + L('डेटा जैसा है वैसा रखा गया है – सुधारना हो तो LO खोलकर सही घंटे भरें।', 'Data is kept as given – open the LO and enter the right hours to fix it.') + '</span></div>' : '') +
      '<div class="tw" style="margin-top:8px"><table class="tbl"><tr><th>LO_ID</th><th>' + L('कक्षा', 'Class') + '</th><th>' + L('इकाई', 'Unit') + '</th><th>Learning outcome</th><th>' + L('घंटे कुल/थ्यो/प्रै', 'Hours tot/th/pr') + '</th><th>' + L('टॉपिक / गतिविधि', 'Topics / activities') + '</th><th></th></tr>' +
      list.map(function (l) { return '<tr' + (l.active ? '' : ' style="opacity:.5"') + '><td class="small">' + esc(l.id) + '</td><td>' + l.c + '</td><td class="small">' + esc(l.p) + '-' + l.u + ' ' + esc(l.un) + '</td><td class="small">' + esc(l.s) + (l.h ? '<br><span class="muted">' + esc(l.h) + '</span>' : '') + '</td><td>' + l.ph + ' / ' + l.th + ' / ' + l.prh + '</td><td>' + l.tt.length + ' / ' + l.pa.length + '</td><td><button class="btn ghost sm" data-lo="' + esc(l.id) + '">✎</button></td></tr>'; }).join('') + '</table></div></div>';
    $('#cCls').onchange = function () { A.curCls = this.value; loadRole(code); };
    $('#cQ').onchange = function () { A.curQ = this.value; loadRole(code); };
    $$('[data-lo]', box).forEach(function (b) { b.onclick = function (e) { e.preventDefault(); loModal(A.cur.los.filter(function (l) { return l.id === b.dataset.lo; })[0], code); }; });
  });
}
function loModal(l, code) {
  var x = l || { c: '', p: 'B', u: '', un: '', n: '', s: '', h: '', ph: '', th: '', prh: '', pr: false, tt: [], pa: [], active: true };
  modal('<h2>' + (l ? esc(l.id) : L('नया LO', 'New LO')) + '</h2><div class="grid3"><div><label>' + L('कक्षा', 'Class') + '</label><input id="lC" type="number" value="' + esc(x.c) + '"' + (l ? ' disabled' : '') + '></div><div><label>Part</label><select id="lP"' + (l ? ' disabled' : '') + '>' + opt('A', 'A', x.p) + opt('B', 'B', x.p) + '</select></div><div><label>' + L('इकाई नं.', 'Unit no.') + '</label><input id="lU" type="number" value="' + esc(x.u) + '"' + (l ? ' disabled' : '') + '></div></div>' +
    '<label>' + L('इकाई का नाम', 'Unit name') + '</label><input id="lUn" value="' + esc(x.un) + '"><label>LO ' + L('नं.', 'no.') + '</label><input id="lN" type="number" value="' + esc(x.n) + '"' + (l ? ' disabled' : '') + '>' +
    '<label>Learning outcome (English)</label><textarea id="lS">' + esc(x.s) + '</textarea><label>' + L('LO शीर्षक (हिंदी)', 'LO title (Hindi)') + '</label><textarea id="lH">' + esc(x.h) + '</textarea>' +
    '<div class="grid3"><div><label>' + L('कुल घंटे', 'Total h') + '</label><input id="lPh" type="number" step="0.1" value="' + esc(x.ph) + '"></div><div><label>' + L('थ्योरी', 'Theory') + '</label><input id="lTh" type="number" step="0.1" value="' + esc(x.th) + '"></div><div><label>' + L('प्रैक्टिकल', 'Practical') + '</label><input id="lPr" type="number" step="0.1" value="' + esc(x.prh) + '"></div></div>' +
    '<label class="tick"><input type="checkbox" id="lHasPr"' + (x.pr ? ' checked' : '') + '> ' + L('प्रायोगिक LO', 'Has practical') + '</label>' +
    '<label>' + L('थ्योरी टॉपिक (हर पंक्ति एक)', 'Theory topics (one per line)') + '</label><textarea id="lTt" class="big">' + esc(x.tt.join('\n')) + '</textarea><label>' + L('प्रायोगिक गतिविधियाँ (हर पंक्ति एक)', 'Practical activities (one per line)') + '</label><textarea id="lPa" class="big">' + esc(x.pa.join('\n')) + '</textarea>' +
    '<label class="tick"><input type="checkbox" id="lAct"' + (x.active !== false ? ' checked' : '') + '> ' + L('सक्रिय', 'Active') + '</label>' +
    '<div class="btns"><button class="btn ghost" id="lX">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="lOk">' + 'Submit' + '</button></div>', function (b) {
    $('#lX', b).onclick = closeModal;
    $('#lOk', b).onclick = function () {
      var lines = function (id) { return $(id, b).value.split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean); };
      var row = { id: l ? l.id : '', jr: code, c: Number($('#lC', b).value), p: $('#lP', b).value, u: Number($('#lU', b).value), un: $('#lUn', b).value.trim(), n: Number($('#lN', b).value), s: $('#lS', b).value.trim(), h: $('#lH', b).value.trim(),
        ph: $('#lPh', b).value, th: $('#lTh', b).value, prh: $('#lPr', b).value, pr: $('#lHasPr', b).checked, tt: lines('#lTt'), pa: lines('#lPa'), active: $('#lAct', b).checked };
      if (!row.c || !row.u || !row.n || !row.s) return toast(L('कक्षा, इकाई, LO नं. और LO लिखें', 'Fill class, unit, LO no. and LO'));
      if (Number(row.ph) < 0 || Number(row.th) < 0 || Number(row.prh) < 0) return toast(ERR.hours);
      api('adminCurSave', { kind: 'lo', row: row }).then(function (r) { if (!r.ok) return fail(r); toast(L('जमा ✓ ', 'Submitted ✓ ') + r.id); closeModal(); loadRole(code); });
    };
  });
}
function roleModal(j) {
  modal('<h2>' + esc(j.code) + '</h2><label>' + L('जॉब रोल', 'Job role') + '</label><input id="jN" value="' + esc(j.name) + '"><label>' + L('सेक्टर', 'Sector') + '</label><input id="jS" value="' + esc(j.sector) + '"><label>QP</label><input id="jQ" value="' + esc(j.qp) + '"><label>' + L('पाठ्यक्रम वर्ष', 'Curriculum year') + '</label><input id="jY" value="' + esc(j.year) + '">' +
    '<label>' + L('कक्षाएँ (जैसे 9,10)', 'Classes (e.g. 9,10)') + '</label><input id="jC" value="' + esc(j.classes.join(',')) + '"><label class="tick"><input type="checkbox" id="jA"' + (j.active ? ' checked' : '') + '> ' + L('सक्रिय', 'Active') + '</label>' +
    '<div class="btns"><button class="btn ghost" id="jX">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="jOk">' + 'Submit' + '</button></div>', function (b) {
    $('#jX', b).onclick = closeModal;
    $('#jOk', b).onclick = function () { api('adminCurSave', { kind: 'role', row: { code: j.code, name: $('#jN', b).value.trim(), sector: $('#jS', b).value.trim(), qp: $('#jQ', b).value.trim(), year: $('#jY', b).value.trim(), classes: $('#jC', b).value.split(',').map(Number).filter(Boolean), active: $('#jA', b).checked } }).then(function (r) { if (!r.ok) return fail(r); toast('✓'); closeModal(); go('curriculum'); }); };
  });
}
function versionsModal() {
  capi('adminCurVersions').then(function (r) {
    modal('<h2>🕘 ' + L('पाठ्यक्रम संस्करण', 'Curriculum versions') + '</h2><p class="small">' + L('हर एक पूरी शीट की कॉपी है। वापस लाने से पहले अभी वाली की भी कॉपी बनती है।', 'Each is a full copy of the sheet. Restoring first saves a copy of the current one.') + '</p>' +
      '<label>' + L('अभी एक कॉपी बनाएँ – नोट', 'Save a copy now – note') + '</label><div class="row" style="gap:8px"><input id="vN"><button class="btn sm" id="vSave">' + L('बनाएँ', 'Save') + '</button></div>' +
      '<div class="tw" style="margin-top:10px"><table class="tbl"><tr><th>' + L('कब', 'When') + '</th><th>' + L('किसने', 'By') + '</th><th>' + L('नोट', 'Note') + '</th><th></th></tr>' + (r.rows || []).map(function (x) { return '<tr><td class="small">' + esc(x[0]) + '</td><td>' + esc(x[1]) + '</td><td class="small">' + esc(x[2]) + '</td><td><a href="' + esc(x[3]) + '" target="_blank" rel="noopener">↗</a> <button class="btn ghost sm" data-rs="' + esc(x[4]) + '">' + L('वापस लाएँ', 'Restore') + '</button></td></tr>'; }).join('') + '</table></div>' +
      '<div class="btns"><button class="btn" id="vX">' + L('बंद करें', 'Close') + '</button></div>', function (b) {
      $('#vX', b).onclick = closeModal;
      $('#vSave', b).onclick = function () { api('adminCurVersionSave', { note: $('#vN', b).value }).then(function (x) { if (!x.ok) return fail(x); toast('✓'); versionsModal(); }); };
      $$('[data-rs]', b).forEach(function (btn) { btn.onclick = function () { if (!confirm(L('यह संस्करण वापस लाएँ? सभी फ़ोन यही पाठ्यक्रम लेंगे।', 'Restore this version? All phones will take this curriculum.'))) return; api('adminCurRestore', { fileId: btn.dataset.rs }).then(function (x) { if (!x.ok) return fail(x); toast(L('वापस आया ✓', 'Restored ✓')); closeModal(); go('curriculum'); }); }; });
    });
  });
}

/* ---------------- complaint / suggestions ---------------- */
var TK_ST = { Open: 'खुली|Open', Answered: 'जवाब दिया|Answered', Closed: 'बंद|Closed' };
PAGE.tickets = function (pg) {
  capi('adminTickets').then(function (r) {
    if (!r.ok) return fail(r); A.tickets = r.tickets;
    var f = A.tf || 'Open', q = (A.tq || '').toLowerCase(), cnt = { all: r.tickets.length, Open: 0, Answered: 0, Closed: 0 };
    r.tickets.forEach(function (t) { cnt[t.status] = (cnt[t.status] || 0) + 1; });
    var cats = {}; r.tickets.forEach(function (t) { cats[t.cat] = (cats[t.cat] || 0) + 1; });
    var list = r.tickets.filter(function (t) { return (f === 'all' || t.status === f) && (!q || [t.vt, t.vtName, t.district, t.subject, t.text, t.cat].join(' ').toLowerCase().indexOf(q) >= 0); });
    pg.innerHTML = '<div class="card"><div class="row" style="gap:6px;flex-wrap:wrap">' + ['Open', 'Answered', 'Closed', 'all'].map(function (k) { return '<button class="chip' + (f === k ? ' on' : '') + '" data-tf="' + k + '">' + (k === 'all' ? L('सभी', 'All') : LL(TK_ST[k])) + ' (' + (cnt[k] || 0) + ')</button>'; }).join('') +
      '<span style="flex:1"></span><input id="tQ" placeholder="🔍" value="' + esc(A.tq || '') + '" style="max-width:220px"><button class="btn ghost sm" id="tCsv">⬇ CSV</button></div>' +
      '<p class="tiny muted" style="margin:8px 0 0">' + Object.keys(cats).map(function (c) { return esc(c) + ': ' + cats[c]; }).join(' · ') + '</p></div>' +
      (list.length ? list.map(function (t) {
        return '<div class="card" data-tk="' + esc(t.id) + '" style="cursor:pointer;border-left:4px solid ' + (t.status === 'Open' ? '#E7A740' : t.status === 'Answered' ? '#8fa3d6' : '#1E8481') + '"><div class="row between"><b>' + esc(t.subject) + '</b><span class="st-pill st-' + esc(t.status) + '">' + esc(LL(TK_ST[t.status] || t.status)) + '</span></div>' +
          '<div class="small">' + esc(String(t.text).slice(0, 200)) + '</div><div class="tiny muted">' + esc(t.cat) + ' · ' + esc(t.vtName) + ' (' + esc(t.vt) + ') · ' + esc(t.district) + ' · ' + esc(t.vtp) + ' · ' + fmtIso(t.created) + ' · ' + t.msgs.length + L(' संदेश', ' messages') + '</div></div>';
      }).join('') : '<div class="card muted">' + L('कुछ नहीं', 'Nothing') + '</div>');
    $$('[data-tf]').forEach(function (b) { b.onclick = function () { A.tf = b.dataset.tf; PAGE.tickets(pg); }; });
    $('#tQ').onchange = function () { A.tq = this.value; PAGE.tickets(pg); };
    $('#tCsv').onclick = function () {
      var rows = [['Ticket ID', 'VT', 'VT name', 'District', 'VTP', 'UDISE', 'Category', 'Subject', 'Text', 'Status', 'Created', 'Answered by', 'Answered at', 'Closed at', 'Thread']].concat(list.map(function (t) { return [t.id, t.vt, t.vtName, t.district, t.vtp, t.udise, t.cat, t.subject, t.text, t.status, t.created, t.answeredBy, t.answeredAt, t.closedAt, t.msgs.map(function (m) { return '[' + m.at + ' ' + m.role + '] ' + m.text; }).join(' || ')]; }));
      var csv = '﻿' + rows.map(function (r2) { return r2.map(function (v) { v = String(v === undefined || v === null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'VCT_complaints_suggestions.csv'; a.click();
    };
    $$('[data-tk]').forEach(function (c) { c.onclick = function () { ticketModal(c.dataset.tk, pg); }; });
  });
};
function ticketModal(id, pg) {
  var t = A.tickets.filter(function (x) { return x.id === id; })[0];
  modal('<h2>' + esc(t.subject) + '</h2><p class="small"><span class="st-pill st-' + esc(t.status) + '">' + esc(LL(TK_ST[t.status] || t.status)) + '</span> ' + esc(t.cat) + ' · ' + esc(t.vtName) + ' (' + esc(t.vt) + ') · ' + esc(t.district) + ' · UDISE ' + esc(t.udise) + '</p>' +
    (t.shot ? '<p class="small"><a href="' + esc(t.shot) + '" target="_blank" rel="noopener">📷 ' + L('स्क्रीनशॉट देखें', 'View screenshot') + ' ↗</a></p>' : '') +
    '<div class="thread" style="max-height:45vh;overflow:auto">' + t.msgs.map(function (m) { return '<div class="msg' + (m.role === 'VT' ? '' : ' me') + '"><div class="w">' + esc(m.role === 'VT' ? 'VT ' + (t.vtName || t.vt) : m.name + ' · Admin') + ' · ' + fmtIso(m.at) + (m.action && m.action !== 'reply' && m.action !== 'created' && m.action !== 'answer' ? ' · ' + esc(m.action) : '') + '</div>' + esc(m.text) + '</div>'; }).join('') + '</div>' +
    (t.status !== 'Closed' ? '<label>' + L('जवाब', 'Answer') + '</label><textarea id="tA" maxlength="1500"></textarea>' : '') +
    '<div class="btns"><button class="btn ghost" id="tX">' + L('बंद करें', 'Close') + '</button>' + (t.status !== 'Closed' ? '<button class="btn" id="tSend">' + L('जवाब भेजें', 'Send answer') + '</button><button class="btn teal" id="tClose">✓ ' + L('जवाब भेजें और बंद करें', 'Answer and close') + '</button>' : '<button class="btn ghost" id="tRe">↺ ' + L('फिर खोलें', 'Reopen') + '</button>') + '</div>', function (b) {
    $('#tX', b).onclick = closeModal;
    function send(close, reopen) {
      var txt = ($('#tA', b) || { value: '' }).value.trim(); if (!reopen && !close && txt.length < 2) return toast(L('जवाब लिखें', 'Write an answer'));
      api('adminTicketReply', { id: t.id, text: txt || (reopen ? L('फिर खोला', 'Reopened') : L('बंद किया', 'Closed')), close: close, reopen: reopen }).then(function (r) { if (!r.ok) return fail(r); toast('✓'); closeModal(); PAGE.tickets(pg); });
    }
    var s1 = $('#tSend', b); if (s1) s1.onclick = function () { send(false); };
    var s2 = $('#tClose', b); if (s2) s2.onclick = function () { send(true); };
    var s3 = $('#tRe', b); if (s3) s3.onclick = function () { send(false, true); };
  });
}

/* ---------------- comments (shared module) ---------------- */
PAGE.comments = function (pg) { CM.render(pg); };

/* ---------------- logs ---------------- */
PAGE.logs = function (pg) {
  var kind = A.logKind || 'change';
  pg.innerHTML = '<div class="card"><div class="row" style="gap:6px"><button class="chip' + (kind === 'change' ? ' on' : '') + '" data-lk="change">' + L('बदलाव लॉग', 'Change log') + '</button><button class="chip' + (kind === 'login' ? ' on' : '') + '" data-lk="login">' + L('लॉगिन लॉग', 'Login log') + '</button></div></div><div id="lBox" class="card muted">…</div>';
  $$('[data-lk]').forEach(function (b) { b.onclick = function () { A.logKind = b.dataset.lk; PAGE.logs(pg); }; });
  capi(kind === 'change' ? 'adminLog' : 'adminLoginLog', { limit: 500 }).then(function (r) {
    var head = kind === 'change' ? [L('समय', 'Time'), 'User', L('स्रोत', 'Source'), L('क्षेत्र', 'Area'), 'Item', L('फ़ील्ड', 'Field'), L('पुराना', 'Old'), L('नया', 'New')] : [L('समय', 'Time'), 'App', 'User', L('भूमिका', 'Role'), L('परिणाम', 'Result'), L('विवरण', 'Detail')];
    $('#lBox').className = 'card'; $('#lBox').innerHTML = '<div class="tw"><table class="tbl"><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>' + (r.rows || []).map(function (x) { return '<tr>' + x.map(function (v) { return '<td class="small">' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  });
};

/* ---------------- start ---------------- */
window.addEventListener('DOMContentLoaded', function () {
  document.documentElement.lang = LANG; $('#langBtn').textContent = LANG === 'hi' ? 'EN' : 'हि';
  $('#langBtn').onclick = function () { LANG = LANG === 'hi' ? 'en' : 'hi'; localStorage.setItem('vct_admin_lang', LANG); location.reload(); };
  $('#logoutBtn').onclick = function () { logout(); };
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () {});
  if (!CFG || !/^https?:/.test(CFG.API_URL || '')) { render('<div class="splash">config.js में API_URL नहीं है – पहले Apps Script deploy करके URL डालें (START.md)।</div>'); return; }
  try { var s = JSON.parse(sessionStorage.getItem('vct_admin') || 'null'); if (s) { A.user = s.user; A.token = s.token; } } catch (e) {}
  if (A.user) shell(); else viewLogin();
});
