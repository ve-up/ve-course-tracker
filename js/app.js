/* VE Course Tracker – simple daily session + check-in app for VTs
 * Built from Kaushal Pragati v1.9.1: same curriculum, LO engine (engine.js), LO picker, login,
 * selfie + GPS check-in and session validation rules (V1–V13, W1–W7), cut down to one simple flow. */
'use strict';
var CFG = window.VCT_CONFIG;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

/* ---------- rules (same defaults as Kaushal Pragati; no session photo in this app, so the photo check is off) ---------- */
var RULES = { verify_hours_pct: 50, verify_tick_pct: 60, verify_practical_pct: 50, verify_photo_required: false, credit_cap_pct: 80, rush_pct: 50, drag_pct: 150,
  w4_theory_streak: 3, attendance_warn_pct: 50, min_void_reason_chars: 5, max_periods: 4 };
var NOT_HELD = [['Holiday', 'अवकाश|Holiday'], ['Exam', 'परीक्षा|Exam'], ['VT leave', 'VT अवकाश पर|VT on leave'], ['VT other duty', 'VT अन्य ड्यूटी पर|VT on other duty'], ['No students', 'छात्र उपस्थित नहीं|No students'], ['Lab not available', 'लैब/कक्ष उपलब्ध नहीं|Lab not available'], ['Event', 'कार्यक्रम / समारोह|Function / event'], ['Half day', 'आधा दिन (कक्षा नहीं लगी)|Half day (class not held)'], ['Other', 'अन्य|Other']];
var CARD_TYPES = [['th', 'थ्योरी|Theory'], ['pr', 'प्रैक्टिकल|Practical'], ['mix', 'आधा-आधा|Half-half'], ['rev', 'दोहराना|Revision']];

/* ---------- language ---------- */
var LANG = localStorage.getItem('vct_lang') || 'hi';
function L(hi, en) { return LANG === 'en' ? en : hi; }
function LL(pair) { var p = pair.split('|'); return L(p[0], p[1]); }
function applyStaticLang() { $$('[data-l]').forEach(function (el) { el.textContent = LL(el.getAttribute('data-l')); }); $('#langBtn').textContent = LANG === 'hi' ? 'EN' : 'हि'; document.documentElement.lang = LANG; }
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

/* ---------- dates, ids, numbers ---------- */
function pad(n) { return (n < 10 ? '0' : '') + n; }
function isoDate(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function today() { return isoDate(new Date()); }
function addDays(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return isoDate(d); }
function fmtDate(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '-' + p[1] + '-' + p[0] : iso; }
function fmtDT(ts) { var d = new Date(ts); return fmtDate(isoDate(d)) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function academicYear(iso) { var d = new Date((iso || today()) + 'T00:00:00'), y = d.getFullYear(); if (d.getMonth() < 3) y--; return y + '-' + String(y + 1).slice(2); }
function uid36() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function newId(prefix) { return S.user.uid + '-' + prefix + '-' + uid36(); }
function num(v, d) { var n = parseFloat(v); return isNaN(n) ? (d === undefined ? 0 : d) : n; }
function r1(x) { return Math.round(x * 10) / 10; }
function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }
function deviceId() { var d = localStorage.getItem('vct_dev'); if (!d) { d = 'D' + uid36(); localStorage.setItem('vct_dev', d); } return d; }
var WEEKDAY = { hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
function wday(iso) { return WEEKDAY[LANG][new Date(iso + 'T00:00:00').getDay()]; }

/* ---------- IndexedDB ---------- */
var DB = (function () {
  var NAME = 've_course_tracker', VER = 1, STORES = ['kv', 'sections', 'forms', 'checkins', 'outbox', 'cur'], db;
  function open() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = function () { STORES.forEach(function (s) { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); }); };
      r.onsuccess = function () { db = r.result; res(db); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function tx(store, mode, fn) {
    return new Promise(function (res, rej) {
      var t = db.transaction(store, mode), out = fn(t.objectStore(store));
      t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
      t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error || new Error('abort')); };
    });
  }
  return {
    open: open,
    all: function (st) { return tx(st, 'readonly', function (s) { return s.getAll(); }); },
    get: function (st, id) { return tx(st, 'readonly', function (s) { return s.get(id); }); },
    put: function (st, o) { return tx(st, 'readwrite', function (s) { s.put(o); }); },
    putMany: function (st, arr) { return tx(st, 'readwrite', function (s) { arr.forEach(function (o) { s.put(o); }); }); },
    del: function (st, id) { return tx(st, 'readwrite', function (s) { s.delete(id); }); },
    clearAll: function () { return Promise.all(STORES.map(function (st) { return tx(st, 'readwrite', function (s) { s.clear(); }); })); }
  };
})();
function kvGet(k) { return DB.get('kv', k).then(function (r) { return r ? r.v : null; }); }
function kvSet(k, v) { return DB.put('kv', { id: k, v: v }); }

/* ---------- state ---------- */
var S = { user: null, profile: null, sections: [], forms: [], checkins: [], outbox: [], cur: {}, jobroles: [], vtps: [], schools: null, syncing: false, authError: false, lastSync: null };
var LOGGED_IN = false;
function loadState() {
  return Promise.all([kvGet('user'), kvGet('profile'), DB.all('sections'), DB.all('forms'), DB.all('checkins'), DB.all('outbox'), DB.all('cur'), kvGet('lastSync')]).then(function (r) {
    S.user = r[0]; S.profile = r[1]; S.sections = r[2]; S.forms = r[3]; S.checkins = r[4];
    S.outbox = r[5].sort(function (a, b) { return a.seq - b.seq; }); S.cur = {}; r[6].forEach(function (c) { S.cur[c.id] = c; }); S.lastSync = r[7];
  });
}
function getJSON(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
function loadStatic() { return Promise.all([getJSON('data/jobroles.json'), getJSON('data/vtps.json')]).then(function (r) { S.jobroles = r[0].filter(function (j) { return j.active !== false; }); S.vtps = r[1]; }); }
function loadSchools() { if (S.schools) return Promise.resolve(S.schools); return getJSON('data/schools.json').then(function (s) { S.schools = s; return s; }); }
function role(code) { return S.jobroles.filter(function (j) { return j.code === code; })[0]; }
function ensureCurriculum(code) {
  if (S.cur[code]) return Promise.resolve(S.cur[code]);
  return getJSON('data/cur/' + code + '.json').then(function (c) { c.id = code; S.cur[code] = c; return DB.put('cur', c).then(function () { return c; }); });
}
function ensureAllCurricula() { var c = {}; mySections().forEach(function (s) { c[s.jr] = 1; }); return Promise.all(Object.keys(c).map(ensureCurriculum)); }
function mySections() { return S.sections.filter(function (s) { return s.active !== false; }).sort(function (a, b) { return a.cls - b.cls || (a.sec < b.sec ? -1 : 1); }); }
function findSec(id) { return S.sections.filter(function (s) { return s.id === id; })[0]; }
function secLabel(s) { return L('कक्षा ', 'Class ') + s.cls + '-' + s.sec + ' · ' + s.jrName; }
function sessionsOf(sec, exceptId) {
  return S.forms.filter(function (f) { return f.type === 'session' && f.status === 'submitted' && f.secId === sec.id && f.id !== exceptId; })
    .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.created || '') < String(b.created || '') ? -1 : 1; });
}
function entryFor(sec, date) { return S.forms.filter(function (f) { return f.type === 'session' && f.status === 'submitted' && f.secId === sec.id && f.date === date; })[0]; }
function checkinToday() { var t = today(); return S.checkins.filter(function (c) { return c.date === t; })[0]; }
function isSetupDone() { return !!(S.profile && S.profile.setupDone && S.profile.udise && mySections().length); }

/* ---------- LO table (KP engine) ---------- */
var ST_NAME = { v: 'verified', c: 'claimed', g: 'going', s: 'started', n: 'not' };
function losOf(sec) { var c = S.cur[sec.jr]; return c ? c.los.filter(function (l) { return l.c === Number(sec.cls) && l.active !== false; }) : []; }
function loTable(sec, exceptId, extra) {
  var list = sessionsOf(sec, exceptId); if (extra) list = list.concat([extra]);
  var eng = kpLoEngine(losOf(sec), list, RULES, null);
  eng.order.forEach(function (id) { var x = eng.map[id]; x.state = ST_NAME[x.st]; x.whyCodes = x.why; x.why = whyLabels(x.why); });
  return eng;
}
function whyLabels(w) {
  return (w || '').split('').map(function (c) {
    return { h: L('कुल घंटे निर्धारित के ' + RULES.verify_hours_pct + '% से कम', 'Total hours below ' + RULES.verify_hours_pct + '% of planned'),
      x: L('प्रैक्टिकल घंटे निर्धारित प्रैक्टिकल के ' + RULES.verify_practical_pct + '% से कम', 'Practical hours below ' + RULES.verify_practical_pct + '% of planned practical'),
      p: L('प्रायोगिक सत्र नहीं', 'No practical session'),
      t: L('थ्योरी टॉपिक ' + RULES.verify_tick_pct + '% से कम टिक', 'Theory topics ticked below ' + RULES.verify_tick_pct + '%'),
      q: L('प्रायोगिक गतिविधियाँ ' + RULES.verify_tick_pct + '% से कम टिक', 'Practical activities ticked below ' + RULES.verify_tick_pct + '%') }[c];
  });
}
function stateLabel(st) { return { verified: L('पूर्ण – सत्यापित', 'Completed – verified'), claimed: L('पूर्ण – असत्यापित', 'Completed – unverified'), going: L('जारी', 'Going'), started: L('शुरू हुआ', 'Started'), not: L('शुरू नहीं', 'Not started') }[st]; }
function loShort(lo) { return lo.p + '-' + lo.u + '.' + lo.n; }
function loText(lo) { return LANG === 'hi' && lo.h ? lo.h : lo.s; }
function secProgress(sec) { if (!S.cur[sec.jr]) return null; var t = loTable(sec), c = kpSectionCore(t); return { tab: t, core: c, pct: pct(c.C, c.P) }; }
function loSuggest(sec, tab) {
  var byLast = function (a, b) { return (tab.map[b].lastDate || '') < (tab.map[a].lastDate || '') ? -1 : 1; };
  var going = tab.order.filter(function (id) { var x = tab.map[id]; return x.n > 0 && !x.claimed; }).sort(byLast);
  var unver = tab.order.filter(function (id) { var x = tab.map[id]; return x.claimed && !x.verified; }).sort(byLast);
  var next = ['B', 'A'].map(function (p) { return tab.order.filter(function (id) { var x = tab.map[id]; return x.lo.p === p && x.n === 0; })[0]; }).filter(Boolean);
  return { going: going, unver: unver, next: next };
}

/* ---------- network & API ---------- */
function isOnline() { return navigator.onLine; }
function apiReady() { return CFG.API_URL && CFG.API_URL.indexOf('http') === 0; }
function api(action, body, timeoutMs) {
  if (!apiReady()) return Promise.reject(new Error('no_api'));
  var payload = Object.assign({ action: action }, body || {});
  if (S.user && action !== 'login' && !payload.token) { payload.uid = S.user.uid; payload.token = S.user.token; }
  var ctrl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 45000);
  return fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctrl ? ctrl.signal : undefined, redirect: 'follow' })
    .then(function (r) { return r.json(); })
    .then(function (j) { clearTimeout(timer); if (j && j.error === 'auth') { S.authError = true; updateTopbar(); } return j; }, function (e) { clearTimeout(timer); throw e; });
}

/* ---------- outbox / sync ---------- */
function enqueue(item) {
  item.id = item.id || ('ob-' + uid36()); item.seq = Date.now() + Math.random(); item.tries = 0;
  S.outbox.push(item);
  return DB.put('outbox', item).then(function () { updateTopbar(); setTimeout(syncNow, 300); });
}
function findRecord(ref) { var list = ref.store === 'checkins' ? S.checkins : S.forms; return list.filter(function (x) { return x.id === ref.id; })[0]; }
function itemPayload(it) {
  if (it.kind === 'master') return { kind: 'master', mkind: it.mkind, rows: it.rows };
  var rec = it.ref ? findRecord(it.ref) : it.record;
  return rec ? { kind: 'record', record: rec } : null;
}
function syncNow(manual) {
  if (S.syncing || !isOnline() || !apiReady() || !S.user || S.authError || S.user.demo) {
    if (manual && S.authError) toast(L('सत्र समाप्त – कृपया दोबारा लॉगिन करें', 'Session expired – please log in again'));
    else if (manual && !isOnline()) toast(L('इंटरनेट नहीं है – डेटा फ़ोन में सुरक्षित है', 'No internet – data is safe on the phone'));
    else if (manual && S.user && S.user.demo) toast(L('डेमो मोड – सर्वर नहीं जुड़ा', 'Demo mode – no server'));
    return Promise.resolve();
  }
  if (!S.outbox.length) { if (manual) toast(L('सब कुछ sync है ✓', 'Everything is synced ✓')); return Promise.resolve(); }
  S.syncing = true; updateTopbar();
  var failed = false;
  function next() {
    if (!S.outbox.length || !isOnline() || failed) return Promise.resolve();
    var batch = [], items = [], bytes = 0;
    for (var i = 0; i < S.outbox.length && batch.length < 10; i++) {
      var it = S.outbox[i], pl = itemPayload(it), size = pl ? JSON.stringify(pl).length : 10;
      if (batch.length && bytes + size > 1500000) break;
      batch.push(it); items.push(pl || { kind: 'skip' }); bytes += size;
    }
    return api('batch', { items: items }, 90000).then(function (res) {
      if (!res || !res.ok || !res.results) { failed = true; return; }
      var chain = Promise.resolve();
      batch.forEach(function (it, k) {
        var r = items[k].kind === 'skip' ? { ok: true } : (res.results[k] || {});
        chain = chain.then(function () {
          if (r.ok) return afterSynced(it, r).then(function () { S.outbox = S.outbox.filter(function (x) { return x.id !== it.id; }); return DB.del('outbox', it.id); });
          it.tries++; it.lastError = r.error || r.message; it.seq = Date.now() + Math.random();
          S.outbox = S.outbox.filter(function (x) { return x.id !== it.id; }).concat([it]);
          return DB.put('outbox', it);
        });
      });
      return chain.then(function () { if (batch.every(function (it) { return it.tries >= 3 && S.outbox.indexOf(it) >= 0; })) failed = true; }).then(next);
    });
  }
  return next().catch(function () {}).then(function () {
    S.syncing = false; S.lastSync = Date.now(); kvSet('lastSync', S.lastSync); updateTopbar();
    if (manual) toast(S.outbox.length ? L('कुछ रिकॉर्ड बाकी हैं, बाद में फिर कोशिश होगी', 'Some records pending, will retry') : L('Sync पूरा ✓', 'Sync complete ✓'));
    var t = curTab(); if (t === 'home' || t === 'entries') handleRoute();
  });
}
function afterSynced(it, res) {
  if (it.kind !== 'record' || !it.ref) return Promise.resolve();
  var rec = findRecord(it.ref); if (!rec) return Promise.resolve();
  rec.sync = 'synced'; if (res.dupOf) rec.serverDup = res.dupOf;
  if (res.urls && res.urls.selfie && rec.selfie && String(rec.selfie).indexOf('data:') === 0) rec.selfie = res.urls.selfie;   // free phone storage
  return DB.put(it.ref.store, rec);
}
function saveMasters(kind, rows) { return enqueue({ kind: 'master', mkind: kind, rows: rows }); }
function saveForm(f) { var i = S.forms.findIndex(function (x) { return x.id === f.id; }); if (i >= 0) S.forms[i] = f; else S.forms.push(f); return DB.put('forms', f); }

/* ---------- UI helpers ---------- */
function render(html) { var m = $('#main'); m.innerHTML = html; window.scrollTo(0, 0); return m; }
function toast(msg, ms) { var t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.add('hidden'); }, ms || 2600); }
function modal(html, onMount) { var m = $('#modal'); $('#modalBox').innerHTML = html; m.classList.remove('hidden'); m.onclick = function (e) { if (e.target === m) closeModal(); }; if (onMount) onMount($('#modalBox')); }
function closeModal() { $('#modal').classList.add('hidden'); $('#modalBox').innerHTML = ''; $('#modalBox').classList.remove('sheet'); }
function confirmBox(title, body, okText, okClass) {
  return new Promise(function (res) {
    modal('<h2>' + esc(title) + '</h2><div>' + body + '</div><div class="btns"><button class="btn ghost" id="mNo">' + L('वापस', 'Back') + '</button><button class="btn ' + (okClass || '') + '" id="mOk">' + esc(okText || L('ठीक है', 'OK')) + '</button></div>', function (b) {
      $('#mNo', b).onclick = function () { closeModal(); res(false); }; $('#mOk', b).onclick = function () { closeModal(); res(true); };
    });
  });
}
function alertBox(title, body) { return new Promise(function (res) { modal('<h2>' + esc(title) + '</h2><div>' + body + '</div><div class="btns"><button class="btn" id="mOk">' + L('ठीक है', 'OK') + '</button></div>', function (b) { $('#mOk', b).onclick = function () { closeModal(); res(); }; }); }); }
function promptBox(title, label, minLen) {
  return new Promise(function (res) {
    modal('<h2>' + esc(title) + '</h2><label>' + esc(label) + '</label><textarea id="mTxt" maxlength="200"></textarea><div class="btns"><button class="btn ghost" id="mNo">' + L('वापस', 'Back') + '</button><button class="btn red" id="mOk">' + L('पुष्टि करें', 'Confirm') + '</button></div>', function (b) {
      $('#mNo', b).onclick = function () { closeModal(); res(null); };
      $('#mOk', b).onclick = function () { var v = $('#mTxt', b).value.trim(); if (v.length < minLen) return toast(L('कारण कम से कम ' + minLen + ' अक्षर का लिखें', 'Write a reason of at least ' + minLen + ' characters')); closeModal(); res(v); };
    });
  });
}
function needOnline() { if (isOnline() || (S.user && S.user.demo)) return true; alertBox(L('इंटरनेट आवश्यक', 'Internet required'), '<p>' + L('यह बदलाव सर्वर पर जाता है, इसके लिए इंटरनेट चाहिए।', 'This change goes to the server and needs internet.') + '</p>'); return false; }
function updateTopbar() {
  $('#netDot').classList.toggle('on', isOnline());
  $('#syncCount').textContent = S.syncing ? '…' : S.outbox.length;
  $('#syncBtn').style.background = S.authError ? '#7E1B1E' : (S.outbox.length ? 'rgba(231,167,64,.85)' : 'rgba(255,255,255,.15)');
}
function bar(p, cls) { p = Math.max(0, Math.min(100, p || 0)); return '<div class="bar ' + (cls || '') + '"><i style="width:' + p + '%"></i></div>'; }
function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (String(sel) === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>'; }
function stepper(id, val, min, max, step) {
  return '<div class="stepper" data-stp="' + id + '" data-min="' + min + '" data-max="' + max + '" data-step="' + (step || 1) + '"><button type="button" data-d="-1" aria-label="minus">−</button><input id="' + id + '" type="number" inputmode="numeric" min="' + min + '" max="' + max + '" value="' + val + '"><button type="button" data-d="1" aria-label="plus">+</button></div>';
}
function bindSteppers(root, onChange) {
  $$('[data-stp]', root).forEach(function (w) {
    var inp = $('input', w), mn = +w.dataset.min, mx = +w.dataset.max, st = +w.dataset.step;
    var set = function (v) { inp.value = Math.max(mn, Math.min(mx, v)); if (onChange) onChange(inp.id, +inp.value); };
    $$('button', w).forEach(function (b) { b.onclick = function () { set(num(inp.value, mn) + st * +b.dataset.d); }; });
    inp.onchange = function () { set(Math.round(num(inp.value, mn))); };
  });
}
function chipRow(name, items, sel, cls) {
  return '<div class="chips big-chips ' + (cls || '') + '" data-chips="' + name + '">' + items.map(function (x) { return '<button type="button" class="chip' + (String(sel) === String(x[0]) ? ' on' : '') + (x[2] ? ' dis' : '') + '" data-v="' + esc(x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>';
}
function bindChipRow(root, name, onPick) { $$('[data-chips="' + name + '"] .chip', root).forEach(function (c) { c.onclick = function () { $$('[data-chips="' + name + '"] .chip', root).forEach(function (x) { x.classList.toggle('on', x === c); }); onPick(c.dataset.v); }; }); }

/* ---------- images, location, hashing ---------- */
function compressImage(file, maxDim, quality) {
  return new Promise(function (res, rej) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, maxDim / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      var ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, c.width, c.height);
      var bh = Math.round(c.width / 20); ctx.font = Math.max(12, Math.round(c.width / 32)) + 'px sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, c.height - bh, c.width, bh);
      ctx.fillStyle = '#fff'; ctx.fillText(fmtDT(Date.now()) + (S.user ? '  ' + S.user.uid : ''), 8, c.height - Math.round(c.width / 70));
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', quality || 0.6));
    };
    img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}
function r6(x) { return Math.round(x * 1e6) / 1e6; }
function getLocation() {
  return new Promise(function (res) {
    if (!navigator.geolocation) return res({ error: 'unsupported' });
    navigator.geolocation.getCurrentPosition(function (p) { res({ lat: r6(p.coords.latitude), lng: r6(p.coords.longitude), acc: Math.round(p.coords.accuracy) }); },
      function (e) { res({ error: e.code === 1 ? 'denied' : 'unavailable' }); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  });
}
function sha256(str) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }); }
function photoHash(str) {
  var h1 = 0xdeadbeef, h2 = 0x41c6ce57, s2 = String(str).slice(String(str).indexOf(',') + 1);
  for (var i = 0; i < s2.length; i++) { var ch = s2.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16) + ':' + s2.length;
}
function mobileError(m) {
  m = String(m || '').trim();
  if (!m) return L('मोबाइल नंबर भरें', 'Enter mobile number');
  if (!/^\d+$/.test(m)) return L('मोबाइल नंबर में सिर्फ़ अंक हों', 'Mobile number must contain digits only');
  if (!/^[6-9]/.test(m)) return L('मोबाइल नंबर 6, 7, 8 या 9 से शुरू होना चाहिए', 'Mobile number must start with 6, 7, 8 or 9');
  if (m.length !== 10) return L('मोबाइल नंबर पूरे 10 अंकों का होना चाहिए (अभी ' + m.length + ')', 'Mobile number must have exactly 10 digits (now ' + m.length + ')');
  return '';
}

/* ================= LOGIN ================= */
function viewLogin(msg) {
  $('#bottomnav').classList.add('hidden');
  render('<div class="login-wrap"><div class="logo-mark">VE</div><h1 class="center">' + L('VE कोर्स ट्रैकर', 'VE Course Tracker') + '</h1>' +
    '<p class="center muted small">' + L('रोज़ का सत्र और Check-in – व्यावसायिक प्रशिक्षकों के लिए', 'Daily session and check-in – for Vocational Trainers') + '</p>' +
    (msg ? '<div class="alert err">' + esc(msg) + '</div>' : '') +
    (!apiReady() ? '<div class="alert">' + L('डेमो मोड: सर्वर लिंक (config.js) अभी नहीं जुड़ा है। डेटा सिर्फ़ इस फ़ोन में रहेगा।', 'Demo mode: server URL (config.js) is not set. Data stays on this phone only.') + '</div>' : '') +
    '<div class="card"><label>' + L('यूज़र आईडी', 'User ID') + '</label><input id="lUid" autocomplete="username" autocapitalize="characters" value="' + esc(S.user ? S.user.uid : '') + '">' +
    '<label>' + L('पासवर्ड', 'Password') + '</label><input id="lPw" type="password" autocomplete="current-password">' +
    '<label class="tick"><input type="checkbox" id="lShow"> ' + L('पासवर्ड दिखाएँ', 'Show password') + '</label>' +
    '<button class="btn block" id="lGo" style="margin-top:12px">' + L('लॉगिन करें', 'Log in') + '</button>' +
    '<p class="tiny muted" style="margin-top:10px">' + L('पहली बार लॉगिन के लिए इंटरनेट चाहिए। उसके बाद बिना इंटरनेट भी लॉगिन हो सकेगा।', 'First login needs internet. After that you can log in offline too.') + '</p></div></div>');
  $('#lShow').onchange = function () { $('#lPw').type = this.checked ? 'text' : 'password'; };
  $('#lPw').onkeydown = function (e) { if (e.key === 'Enter') doLogin(); };
  $('#lGo').onclick = doLogin;
}
function doLogin() {
  var uid = $('#lUid').value.trim(), pw = $('#lPw').value;
  if (!uid || !pw) return toast(L('यूज़र आईडी और पासवर्ड भरें', 'Enter user ID and password'));
  var btn = $('#lGo'); btn.disabled = true; btn.textContent = L('जाँच हो रही है…', 'Checking…');
  sha256(uid.toLowerCase() + ':' + pw + ':vct-offline').then(function (h) {
    if (!apiReady()) return finishLogin({ uid: uid.toUpperCase(), name: uid, mobile: '', token: 'demo', offHash: h, lastOnline: Date.now(), demo: true });
    if (!isOnline()) return offlineLogin(uid, h);
    return api('login', { uid: uid, pw: pw }, 30000).then(function (res) {
      if (!res.ok) throw new Error(loginErr(res));
      var go = function (offH) { return finishLogin({ uid: res.user.uid, name: res.user.name, mobile: res.user.mobile, token: res.token, offHash: offH, lastOnline: Date.now() }); };
      if (res.mustChange) return forcePwChange(uid, pw, res.token, res.user.uid).then(function (np) { return sha256(uid.toLowerCase() + ':' + np + ':vct-offline'); }).then(go);
      return go(h);
    }, function (e) { if (e && e.message && e.message.indexOf(' ') > 0) throw e; return offlineLogin(uid, h); });
  }).catch(function (e) { btn.disabled = false; btn.textContent = L('लॉगिन करें', 'Log in'); toast(e.message || String(e), 4000); });
}
function loginErr(res) {
  if (res.error === 'inactive') return L('यह खाता निष्क्रिय है', 'This account is inactive');
  if (res.error === 'locked') return L('बहुत बार गलत पासवर्ड – खाता ' + (res.minutes || 15) + ' मिनट के लिए बंद है।', 'Too many wrong passwords – account locked for ' + (res.minutes || 15) + ' minutes.');
  return L('यूज़र आईडी या पासवर्ड गलत है', 'Wrong user ID or password') + (res.left !== undefined && res.left <= 3 ? ' · ' + L('बचे प्रयास: ', 'attempts left: ') + res.left : '');
}
function forcePwChange(uid, oldPw, token, serverUid) {
  return new Promise(function (res, rej) {
    modal('<h2>🔑 ' + L('नया पासवर्ड बनाएँ', 'Set a new password') + '</h2><p class="small">' + L('पहली बार लॉगिन – सुरक्षा के लिए अपना नया पासवर्ड बनाएँ।', 'First login – choose your own new password.') + '</p>' +
      '<label>' + L('नया पासवर्ड (कम से कम 6 अक्षर, अंक सहित)', 'New password (min 6 chars, with a digit)') + '</label><input id="fpN" type="password"><label>' + L('दोबारा लिखें', 'Repeat') + '</label><input id="fpN2" type="password">' +
      '<div class="btns"><button class="btn ghost" id="fpNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="fpOk">' + L('सहेजें', 'Save') + '</button></div>', function (b) {
      $('#fpNo', b).onclick = function () { closeModal(); rej(new Error(L('नया पासवर्ड बनाए बिना लॉगिन नहीं होगा', 'Login needs a new password'))); };
      $('#fpOk', b).onclick = function () {
        var n = $('#fpN', b).value, btn = this;
        if (n.length < 6 || !/\d/.test(n)) return toast(L('कम से कम 6 अक्षर और 1 अंक', 'At least 6 characters and 1 digit'));
        if (n !== $('#fpN2', b).value) return toast(L('दोनों पासवर्ड एक जैसे नहीं', 'Passwords do not match'));
        if (n === oldPw || n.toLowerCase() === uid.toLowerCase()) return toast(L('पुराना पासवर्ड या यूज़र आईडी नहीं चलेगा', 'Cannot reuse old password or user ID'));
        btn.disabled = true;
        api('changePassword', { uid: serverUid, token: token, oldPw: oldPw, newPw: n }, 30000).then(function (r) {
          if (!r.ok) { btn.disabled = false; return toast(L('पासवर्ड बदल नहीं सका', 'Could not change password')); }
          closeModal(); toast(L('पासवर्ड बदला ✓', 'Password changed ✓')); res(n);
        }, function () { btn.disabled = false; toast(L('नेटवर्क त्रुटि', 'Network error')); });
      };
    });
    $('#modal').onclick = null;
  });
}
function offlineLogin(uid, h) {
  var u = S.user;
  if (!u || u.uid.toLowerCase() !== uid.toLowerCase()) throw new Error(L('इस फ़ोन पर पहली बार लॉगिन के लिए इंटरनेट चाहिए', 'Internet is needed for the first login on this phone'));
  if (u.offHash !== h) throw new Error(L('यूज़र आईडी या पासवर्ड गलत है', 'Wrong user ID or password'));
  if (Date.now() - (u.lastOnline || 0) > CFG.OFFLINE_LOGIN_DAYS * 864e5) throw new Error(L(CFG.OFFLINE_LOGIN_DAYS + ' दिन से online लॉगिन नहीं हुआ – इंटरनेट चालू करें', 'No online login for ' + CFG.OFFLINE_LOGIN_DAYS + ' days – please connect'));
  return finishLogin(Object.assign({}, u), true);
}
function finishLogin(u, offline) {
  var p = Promise.resolve();
  if (S.user && S.user.uid.toLowerCase() !== u.uid.toLowerCase()) {
    if (S.outbox.length) return alertBox(L('पिछले यूज़र का डेटा बाकी है', 'Previous user has unsynced data'), '<p>' + L('इस फ़ोन पर ' + S.user.uid + ' के ' + S.outbox.length + ' रिकॉर्ड अभी sync नहीं हुए। पहले उन्हें sync करें।', S.outbox.length + ' records of ' + S.user.uid + ' are not synced yet. Sync them first.') + '</p>');
    p = DB.clearAll().then(loadState);
  }
  return p.then(function () { S.user = u; S.authError = false; return kvSet('user', u); }).then(function () { return kvSet('session', true); })
    .then(function () { if (!offline && !u.demo && !S.forms.length && !S.sections.length) return restoreFromServer(); })
    .then(function () { return ensureAllCurricula().catch(function () {}); })
    .then(function () { LOGGED_IN = true; toast(L('स्वागत है, ', 'Welcome, ') + ((S.profile && S.profile.name) || u.name)); route(isSetupDone() ? '#home' : '#setup'); syncNow(); });
}
function restoreFromServer() {
  return api('pull', {}, 60000).then(function (res) {
    if (!res || !res.ok || !res.data) return;
    var d = res.data, forms = (d.sessions || []).map(function (f) { f.sync = 'synced'; return f; }), chk = (d.checkins || []).map(function (c) { c.sync = 'synced'; return c; });
    return Promise.all([d.profile ? kvSet('profile', d.profile) : null, DB.putMany('sections', d.sections || []), DB.putMany('forms', forms), DB.putMany('checkins', chk)]).then(loadState);
  }).catch(function () {});
}
function logout() {
  var go = function () { kvSet('session', false).then(function () { LOGGED_IN = false; closeModal(); viewLogin(); }); };
  if (S.outbox.length) confirmBox(L('लॉगआउट', 'Log out'), '<p>' + L(S.outbox.length + ' रिकॉर्ड अभी sync नहीं हुए। वे इस फ़ोन में सुरक्षित रहेंगे और अगली बार sync होंगे।', S.outbox.length + ' records are not synced yet. They stay safe on this phone and sync next time.') + '</p>', L('लॉगआउट करें', 'Log out'), 'red').then(function (ok) { if (ok) go(); });
  else go();
}

/* ================= ONE-TIME SETUP: me, my school, my classes ================= */
function viewSetup() {
  $('#bottomnav').classList.toggle('hidden', !isSetupDone());
  var p = S.profile || { name: S.user.name || '', mobile: S.user.mobile || '' };
  var locked = !!(p.udise && S.forms.length), secs = mySections();
  render('<h1>' + L('मेरी जानकारी', 'My details') + '</h1>' + (!isSetupDone() ? '<p class="small muted">' + L('सिर्फ़ एक बार भरना है। बाद में ⋮ मेनू से बदल सकते हैं।', 'Fill only once. You can change it later from the ⋮ menu.') + '</p>' : '') +
    '<div class="card"><div class="q"><span class="stepno">1</span>' + L('आप', 'You') + '</div>' +
    '<label>' + L('नाम', 'Name') + ' <span class="req">*</span></label><input id="pName" maxlength="80" value="' + esc(p.name) + '">' +
    '<label>' + L('मोबाइल नंबर', 'Mobile number') + ' <span class="req">*</span></label><input id="pMob" inputmode="numeric" maxlength="10" value="' + esc(p.mobile) + '">' +
    '<label>' + L('VTP (प्रशिक्षण प्रदाता)', 'VTP (training provider)') + ' <span class="req">*</span></label><select id="pVtp"><option value="">— ' + L('चुनें', 'Select') + ' —</option>' + S.vtps.map(function (v) { return opt(v, v, p.vtp); }).join('') + '</select></div>' +
    '<div class="card"><div class="q"><span class="stepno">2</span>' + L('विद्यालय', 'School') + '</div>' +
    (p.udise ? '<div class="alert ok"><b>' + esc(p.school) + '</b><br>UDISE ' + esc(p.udise) + ' · ' + esc(p.district) + (p.block ? ' · ' + esc(p.block) : '') + '</div>' : '') +
    (locked ? '<p class="small muted">' + L('इस स्कूल पर एंट्री हो चुकी है, इसलिए स्कूल बदला नहीं जा सकता।', 'Entries exist for this school, so it cannot be changed.') + '</p>' : '<div id="schoolPick"><p class="small muted">' + L('स्कूल सूची लोड हो रही है…', 'Loading school list…') + '</p></div>') + '</div>' +
    '<div class="card"><div class="q"><span class="stepno">3</span>' + L('मेरी VE कक्षाएँ', 'My VE classes') + '</div>' +
    (secs.length ? secs.map(function (s) { return '<div class="list-item"><div class="grow"><b>' + esc(secLabel(s)) + '</b><div class="tiny muted">' + L('पीरियड/सप्ताह ', 'Periods/week ') + s.ppw + ' × ' + s.mpp + L(' मि.', ' min') + ' · ' + L('नामांकन ', 'Enrolled ') + L('बालक ', 'B ') + s.enB + ' / ' + L('बालिका ', 'G ') + s.enG + '</div></div><button class="btn ghost sm" data-edit="' + s.id + '">' + L('बदलें', 'Edit') + '</button></div>'; }).join('')
      : '<p class="small muted">' + L('जिन कक्षा-सेक्शन को आप VE पढ़ाते हैं, उन्हें जोड़ें।', 'Add each class-section where you teach VE.') + '</p>') +
    '<button class="btn teal block" id="secAdd" style="margin-top:10px">＋ ' + L('कक्षा जोड़ें', 'Add class') + '</button></div>' +
    '<button class="btn block" id="pSave" style="min-height:54px">' + (isSetupDone() ? L('सहेजें', 'Save') : L('सहेजें और शुरू करें', 'Save and start')) + ' →</button>');
  var picked = S._draftSchool || (p.udise ? { udise: p.udise, school: p.school, district: p.district, block: p.block, blockByVt: p.blockByVt } : null);
  var pp = picked ? Object.assign({}, p, { udise: picked.udise, district: picked.district, blockByVt: picked.blockByVt }) : p;
  if (!locked) loadSchools().then(function (list) { schoolPicker(list, pp, function (s) { picked = s; S._draftSchool = s; }); }).catch(function () { $('#schoolPick').innerHTML = '<div class="alert err">' + L('स्कूल सूची लोड नहीं हुई – इंटरनेट जाँचें', 'Could not load school list – check internet') + '</div>'; });
  function collectProfile() { return { name: $('#pName').value.trim(), mobile: $('#pMob').value.trim(), vtp: $('#pVtp').value }; }
  $('#secAdd').onclick = function () { if (!picked) return toast(L('पहले विद्यालय चुनें', 'Select the school first')); S._draftProfile = collectProfile(); sectionModal(null, picked); };
  $$('[data-edit]').forEach(function (b) { b.onclick = function () { S._draftProfile = collectProfile(); sectionModal(findSec(b.dataset.edit), picked); }; });
  if (S._draftProfile) { $('#pName').value = S._draftProfile.name; $('#pMob').value = S._draftProfile.mobile; $('#pVtp').value = S._draftProfile.vtp; }
  $('#pSave').onclick = function () {
    var d = collectProfile();
    if (!d.name) return toast(L('नाम भरें', 'Enter name'));
    var me = mobileError(d.mobile); if (me) return toast(me);
    if (!d.vtp) return toast(L('VTP चुनें', 'Select VTP'));
    if (!picked) return toast(L('अपना विद्यालय चुनें', 'Select your school'));
    if (!picked.block && !picked.blockByVt) return toast(L('अपना ब्लॉक चुनें', 'Select your block'));
    if (!mySections().length) return toast(L('कम से कम एक कक्षा जोड़ें', 'Add at least one class'));
    if (!needOnline()) return;
    var np = Object.assign({}, p, d, { udise: picked.udise, school: picked.school, district: picked.district, block: picked.block || picked.blockByVt, blockByVt: picked.blockByVt || '', setupDone: true, updated: Date.now() });
    S.profile = np; S._draftProfile = null; S._draftSchool = null; S.schools = null;
    var fix = mySections().filter(function (s) { return s.udise !== np.udise; });
    fix.forEach(function (s) { s.udise = np.udise; });
    kvSet('profile', np).then(function () { return saveMasters('profile', [np]); })
      .then(function () { if (fix.length) return DB.putMany('sections', fix).then(function () { return saveMasters('sections', fix); }); })
      .then(ensureAllCurricula).then(function () { toast(L('सहेजा ✓', 'Saved ✓')); route('#home'); }, function () { toast(L('पाठ्यक्रम लोड नहीं हुआ – इंटरनेट जाँचें', 'Curriculum did not load – check internet')); });
  };
}
function blocksOf(list, district) { var b = {}; list.forEach(function (s) { if (s[2] === district && s[3]) b[s[3]] = 1; }); return Object.keys(b).sort(); }
function schoolPicker(list, p, onPick) {
  var districts = {}; list.forEach(function (s) { districts[s[2]] = 1; });
  var box = $('#schoolPick'), cur = null;
  box.innerHTML = '<label>' + L('UDISE कोड से खोजें (2–3 अंक लिखें)', 'Search by UDISE code (type 2–3 digits)') + '</label><input id="sUdise" inputmode="numeric" maxlength="11" placeholder="91…" autocomplete="off"><div id="sSugg"></div>' +
    '<p class="center small muted">— ' + L('या', 'or') + ' —</p><label>' + L('ज़िला', 'District') + '</label><select id="sDist"><option value="">— ' + L('चुनें', 'Select') + ' —</option>' + Object.keys(districts).sort().map(function (d) { return opt(d, d, p.district); }).join('') + '</select>' +
    '<label>' + L('विद्यालय', 'School') + '</label><input id="sFilter" placeholder="' + L('नाम से छाँटें…', 'Filter by name…') + '"><select id="sSchool"><option value="">—</option></select><div id="sChosen"></div>';
  function fillSchools() {
    var d = $('#sDist').value, f = $('#sFilter').value.trim().toUpperCase(), rows = list.filter(function (s) { return s[2] === d && (!f || s[1].toUpperCase().indexOf(f) >= 0); });
    $('#sSchool').innerHTML = '<option value="">— ' + L('चुनें', 'Select') + ' (' + rows.length + ') —</option>' + rows.map(function (s) { return opt(s[0], s[1] + ' (' + s[0] + ')', p.udise); }).join('');
  }
  function choose(s) {
    if (!s) { cur = null; $('#sChosen').innerHTML = ''; onPick(null); return; }
    cur = { udise: s[0], school: s[1], district: s[2], block: s[3], blockByVt: s[3] ? '' : (p.udise === s[0] ? p.blockByVt || '' : '') };
    $('#sChosen').innerHTML = '<div class="alert ok" style="margin-top:10px"><b>' + esc(s[1]) + '</b><br>UDISE ' + esc(s[0]) + ' · ' + esc(s[2]) + (s[3] ? ' · ' + esc(s[3]) : '') + '</div>' +
      (s[3] ? '' : '<label>' + L('ब्लॉक (सूची में नहीं है – चुनें)', 'Block (missing in list – select)') + ' <span class="req">*</span></label><select id="sBlock"><option value="">— ' + L('चुनें', 'Select') + ' —</option>' + blocksOf(list, s[2]).map(function (b) { return opt(b, b, cur.blockByVt); }).join('') + '</select>');
    var bs = $('#sBlock'); if (bs) bs.onchange = function () { cur.blockByVt = this.value; onPick(cur); };
    onPick(cur);
  }
  $('#sDist').onchange = function () { fillSchools(); choose(null); };
  $('#sFilter').oninput = fillSchools;
  $('#sSchool').onchange = function () { var v = this.value; choose(list.filter(function (s) { return s[0] === v; })[0]); };
  $('#sUdise').oninput = function () {
    var v = this.value.replace(/\D/g, ''), b2 = $('#sSugg');
    if (v.length < 2) { b2.innerHTML = ''; return; }
    var hits = list.filter(function (x) { return x[0].indexOf(v) >= 0; });
    if (!hits.length) { b2.innerHTML = '<div class="alert err small" style="margin-top:6px">' + L('इस कोड से कोई स्कूल नहीं मिला', 'No school matches this code') + '</div>'; return; }
    b2.innerHTML = '<div class="card tight" style="margin-top:6px;max-height:260px;overflow:auto">' + (hits.length > 30 ? '<p class="tiny muted">' + hits.length + L(' स्कूल – और अंक लिखें', ' schools – type more digits') + '</p>' : '') +
      hits.slice(0, 30).map(function (x) { return '<div class="list-item" data-u="' + x[0] + '"><div class="grow"><b class="small">' + esc(x[1]) + '</b><div class="tiny muted">' + x[0] + ' · ' + esc(x[2]) + (x[3] ? ' · ' + esc(x[3]) : '') + '</div></div></div>'; }).join('') + '</div>';
    $$('[data-u]', b2).forEach(function (r) { r.onclick = function () { var s = list.filter(function (x) { return x[0] === r.dataset.u; })[0]; $('#sUdise').value = s[0]; b2.innerHTML = ''; $('#sDist').value = s[2]; fillSchools(); $('#sSchool').value = s[0]; choose(s); }; });
  };
  if (p.district) { fillSchools(); if (p.udise) { var s0 = list.filter(function (x) { return x[0] === p.udise; })[0]; if (s0) choose(s0); } }
}
/* add / edit a class: everything by tapping (chips + steppers) */
function sectionModal(s, school) {
  if (!needOnline()) return;
  var hasData = s && S.forms.some(function (f) { return f.secId === s.id; });
  var d = s ? { sector: s.sector, jr: s.jr, cls: s.cls, sec: s.sec } : { sector: '', jr: '', cls: '', sec: 'A' };
  var sectors = {}; S.jobroles.forEach(function (j) { sectors[j.sector] = 1; });
  modal('<h2>' + (s ? L('कक्षा बदलें', 'Edit class') : L('नई कक्षा', 'New class')) + '</h2>' +
    (hasData ? '<div class="alert">' + esc(secLabel(s)) + '<br><span class="small">' + L('इस कक्षा की एंट्री हो चुकी है – सिर्फ़ पीरियड और नामांकन बदल सकते हैं।', 'Entries exist – only periods and enrolment can be changed.') + '</span></div>' :
      '<label>' + L('सेक्टर', 'Sector') + ' <span class="req">*</span></label>' + chipRow('sector', Object.keys(sectors).sort().map(function (x) { return [x, x]; }), d.sector) +
      '<div id="jrBox"></div><div id="clsBox"></div>' +
      '<label>' + L('सेक्शन', 'Section') + ' <span class="req">*</span></label>' + chipRow('sec', 'ABCDEF'.split('').map(function (x) { return [x, x]; }), d.sec)) +
    '<div class="stp-row"><span class="lbl">' + L('VE पीरियड / सप्ताह', 'VE periods / week') + '</span>' + stepper('mPpw', s ? s.ppw : 6, 1, 20) + '</div>' +
    '<div class="stp-row"><span class="lbl">' + L('मिनट / पीरियड', 'Minutes / period') + '</span>' + stepper('mMpp', s ? s.mpp : 40, 20, 90, 5) + '</div>' +
    '<label>' + L('VE में नामांकित छात्र', 'Students enrolled in VE') + '</label>' +
    '<div class="stp-row"><span class="lbl">👦 ' + L('बालक', 'Boys') + '</span>' + stepper('mEnB', s ? s.enB : 0, 0, 150) + '</div>' +
    '<div class="stp-row"><span class="lbl">👧 ' + L('बालिका', 'Girls') + '</span>' + stepper('mEnG', s ? s.enG : 0, 0, 150) + '</div>' +
    '<div class="btns"><button class="btn ghost" id="mNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="mOk">' + L('सहेजें', 'Save') + '</button></div>' +
    (s && !hasData ? '<button class="btn red block sm" id="mDel" style="margin-top:8px">✕ ' + L('यह कक्षा हटाएँ', 'Remove this class') + '</button>' : ''), function (b) {
    bindSteppers(b);
    function drawRole() {
      var jrs = S.jobroles.filter(function (j) { return j.sector === d.sector; });
      if (jrs.length === 1 && !d.jr) d.jr = jrs[0].code;
      $('#jrBox', b).innerHTML = d.sector ? '<label>' + L('जॉब रोल', 'Job role') + ' <span class="req">*</span></label>' + chipRow('jr', jrs.map(function (j) { return [j.code, j.name]; }), d.jr) : '';
      bindChipRow(b, 'jr', function (v) { d.jr = v; d.cls = ''; drawCls(); });
      drawCls();
    }
    function drawCls() {
      var j = role(d.jr);
      if (j && j.classes.length && j.classes.indexOf(Number(d.cls)) < 0) d.cls = '';
      $('#clsBox', b).innerHTML = j ? '<label>' + L('कक्षा', 'Class') + ' <span class="req">*</span></label>' + chipRow('cls', j.classes.map(function (c) { return [c, c]; }), d.cls) : '';
      bindChipRow(b, 'cls', function (v) { d.cls = Number(v); });
    }
    if (!hasData) { bindChipRow(b, 'sector', function (v) { d.sector = v; d.jr = ''; drawRole(); }); bindChipRow(b, 'sec', function (v) { d.sec = v; }); drawRole(); }
    $('#mNo', b).onclick = closeModal;
    var del = $('#mDel', b); if (del) del.onclick = function () { s.active = false; s.updated = Date.now(); DB.put('sections', s).then(function () { return saveMasters('sections', [s]); }).then(function () { closeModal(); viewSetup(); }); };
    $('#mOk', b).onclick = function () {
      var ppw = num($('#mPpw', b).value), mpp = num($('#mMpp', b).value), enB = num($('#mEnB', b).value), enG = num($('#mEnG', b).value);
      if (!d.jr || !d.cls || !d.sec) return toast(L('सेक्टर, जॉब रोल, कक्षा और सेक्शन चुनें', 'Choose sector, job role, class and section'));
      if (!(ppw >= 1 && ppw <= 20) || !(mpp >= 20 && mpp <= 90)) return toast(L('पीरियड 1–20 और मिनट 20–90 के बीच भरें', 'Periods 1–20 and minutes 20–90'));
      if (enB + enG < 1) return toast(L('नामांकित छात्रों की संख्या भरें', 'Enter the number of enrolled students'));
      var dup = mySections().filter(function (x) { return x.jr === d.jr && Number(x.cls) === Number(d.cls) && x.sec === d.sec && (!s || x.id !== s.id); })[0];
      if (dup) return toast(L('यह कक्षा पहले से जुड़ी है', 'This class already exists'));
      var j = role(d.jr), rec = s || { id: S.user.uid + '-S' + uid36(), created: Date.now(), ay: academicYear(), vt: S.user.uid };
      Object.assign(rec, { udise: school.udise, jr: d.jr, jrName: j.name, sector: j.sector, cls: Number(d.cls), sec: d.sec, ppw: ppw, mpp: mpp, enB: enB, enG: enG, active: true, updated: Date.now() });
      if (!s) S.sections.push(rec);
      ensureCurriculum(d.jr).catch(function () {}).then(function () { return DB.put('sections', rec); }).then(function () { return saveMasters('sections', [rec]); }).then(function () { closeModal(); viewSetup(); });
    };
  });
}

/* ================= HOME ================= */
function viewHome() {
  if (!isSetupDone()) return route('#setup');
  var ci = checkinToday(), t = today(), dates = [];
  for (var i = 1; i <= CFG.BACKDATE_DAYS; i++) dates.push(addDays(t, -i));
  var h = '<p class="small muted" style="margin:2px 0 8px">' + wday(t) + ', ' + fmtDate(t) + ' · ' + esc(S.profile.school) + '</p>' +
    (ci ? '<button class="big done" id="hCi"><span class="ic">✅</span><span>' + L('आज का Check-in हो गया', 'Checked in today') + '<small>' + esc(ci.time) + (ci.sync === 'synced' ? ' · synced' : ' · ' + L('sync बाकी', 'sync pending')) + '</small></span></button>'
      : '<button class="big" id="hCi"><span class="ic">📍</span><span>' + L('आज का Check-in करें', 'Check in for today') + '<small>' + L('सेल्फ़ी + लोकेशन', 'Selfie + location') + '</small></span></button>') +
    '<h2 style="margin-top:18px">' + L('मेरी कक्षाएँ – आज का सत्र', 'My classes – today\'s session') + '</h2>';
  mySections().forEach(function (s) {
    var e = entryFor(s, t), pr = secProgress(s), missed = dates.filter(function (d) { return !entryFor(s, d); });
    h += '<div class="cls-card' + (e ? ' ok' : '') + '"><div class="row between"><span class="t">' + esc(L('कक्षा ', 'Class ') + s.cls + '-' + s.sec) + '</span>' + (pr ? '<span class="small"><b>' + pr.pct + '%</b> ' + L('पाठ्यक्रम', 'course') + '</span>' : '') + '</div>' +
      '<div class="small muted">' + esc(s.jrName) + '</div>' + (pr ? bar(pr.pct) : '') +
      (e ? '<div class="alert ok" style="margin:8px 0 0">✓ ' + (e.held ? L('आज भरा: ', 'Filled today: ') + e.periods + L(' पीरियड, ', ' period(s), ') + e.present + L(' उपस्थित', ' present') : L('आज: सत्र नहीं हुआ', 'Today: not held')) + '</div>'
        : '<button class="btn block" data-new="' + s.id + '|' + t + '">＋ ' + L('आज का सत्र भरें', 'Fill today\'s session') + '</button>') +
      (missed.length ? '<div class="miss">' + L('बाकी: ', 'Pending: ') + missed.map(function (d) { return '<a href="#" data-new="' + s.id + '|' + d + '">' + wday(d) + ' ' + fmtDate(d).slice(0, 5) + '</a>'; }).join(' · ') + '</div>' : '') + '</div>';
  });
  render(h);
  $('#hCi').onclick = function () { route('#checkin'); };
  $$('[data-new]').forEach(function (b) { b.onclick = function (ev) { ev.preventDefault(); var p = b.dataset.new.split('|'); S._newSes = { secId: p[0], date: p[1] }; route('#session'); }; });
}

/* ================= CHECK-IN (selfie + GPS, as in Kaushal Pragati) ================= */
function viewCheckin() {
  if (!isSetupDone()) return route('#setup');
  var ci = checkinToday();
  if (ci) return render('<h1>' + L('आज का Check-in', 'Today\'s check-in') + '</h1><div class="card"><div class="alert ok">✓ ' + L('आज ' + ci.time + ' बजे Check-in हो चुका है', 'Checked in today at ' + ci.time) + '</div>' +
    (ci.selfie ? '<img class="photo-prev" src="' + esc(ci.selfie) + '" alt="selfie" onerror="this.remove()">' : '') +
    '<p class="small">' + L('लोकेशन: ', 'Location: ') + ci.lat + ', ' + ci.lng + ' (±' + ci.acc + ' m)</p><a class="btn block" href="#home">' + L('होम पर जाएँ', 'Go home') + '</a></div>');
  var c = { selfie: null, loc: null };
  render('<h1>' + L('आज का Check-in', 'Today\'s check-in') + '</h1><div class="card"><p class="small muted">' + fmtDate(today()) + ' · ' + esc(S.profile.school) + '</p>' +
    '<div class="q"><span class="stepno">1</span>' + L('सेल्फ़ी लें', 'Take a selfie') + '</div><input type="file" id="ciCam" accept="image/*" capture="user" class="hidden">' +
    '<button class="btn ghost block" id="ciShot" style="min-height:54px">📷 ' + L('कैमरा खोलें', 'Open camera') + '</button><div id="ciPrev"></div>' +
    '<div class="q"><span class="stepno">2</span>' + L('लोकेशन', 'Location') + '</div><div id="ciLoc" class="small muted">' + L('लोकेशन ली जा रही है…', 'Getting location…') + '</div>' +
    '<button class="btn ghost sm" id="ciRetry" style="margin-top:6px">↻ ' + L('दोबारा लोकेशन लें', 'Retry location') + '</button>' +
    '<div class="submit-bar"><button class="btn teal" id="ciSave">✓ ' + L('Check-in दर्ज करें', 'Record check-in') + '</button></div></div>');
  function locate() {
    $('#ciLoc').textContent = L('लोकेशन ली जा रही है…', 'Getting location…');
    getLocation().then(function (g) {
      c.loc = g;
      $('#ciLoc').innerHTML = g.error ? '<span style="color:var(--red)">' + (g.error === 'denied' ? L('लोकेशन की अनुमति नहीं मिली – फ़ोन में Location चालू करें।', 'Location permission denied – turn on Location.') : L('लोकेशन नहीं मिली – खुली जगह में दोबारा कोशिश करें।', 'Location not found – retry in an open area.')) + '</span>' : '✓ ' + g.lat + ', ' + g.lng + ' (±' + g.acc + ' m)';
    });
  }
  locate();
  $('#ciRetry').onclick = locate;
  $('#ciShot').onclick = function () { $('#ciCam').click(); };
  $('#ciCam').onchange = function () { var f = this.files[0]; if (!f) return; compressImage(f, 640, 0.6).then(function (d) { c.selfie = d; $('#ciPrev').innerHTML = '<img class="photo-prev" src="' + d + '">'; $('#ciShot').textContent = '📷 ' + L('सेल्फ़ी बदलें', 'Retake selfie'); }); };
  $('#ciSave').onclick = function () {
    if (!c.selfie) return toast(L('पहले सेल्फ़ी लें', 'Take a selfie first'));
    if (!c.loc || c.loc.error) return gpsHelp(c.loc && c.loc.error);
    if (checkinToday()) return route('#home');
    var now = new Date();
    var rec = { id: newId('CHK'), type: 'checkin', vt: S.user.uid, udise: S.profile.udise, date: today(), time: pad(now.getHours()) + ':' + pad(now.getMinutes()), lat: c.loc.lat, lng: c.loc.lng, acc: c.loc.acc, selfie: c.selfie, created: now.toISOString(), sync: 'pending', appVer: CFG.APP_VERSION, devId: deviceId(), phash: photoHash(c.selfie) };
    S.checkins.push(rec);
    DB.put('checkins', rec).then(function () { return enqueue({ kind: 'record', ref: { store: 'checkins', id: rec.id } }); }).then(function () { toast(L('Check-in दर्ज ✓', 'Checked in ✓')); route('#home'); });
  };
}
function gpsHelp(err) {
  alertBox(L('लोकेशन के बिना Check-in नहीं हो सकता', 'Check-in needs your location'),
    '<p class="small">' + (err === 'denied' ? L('इस ऐप को लोकेशन की अनुमति नहीं मिली है।', 'This app was not allowed to use location.') : L('फ़ोन से लोकेशन नहीं मिली।', 'The phone could not get a location.')) + '</p><ol class="small">' +
    '<li>' + L('फ़ोन की ऊपर वाली पट्टी नीचे खींचें और <b>Location</b> चालू करें।', 'Pull down the top bar and turn <b>Location</b> on.') + '</li>' +
    '<li>' + L('Chrome में पते के बाईं ओर 🔒 दबाएँ → <b>Permissions → Location → Allow</b>।', 'In Chrome tap 🔒 left of the address → <b>Permissions → Location → Allow</b>.') + '</li>' +
    '<li>' + L('खुली जगह / खिड़की के पास जाकर "↻ दोबारा लोकेशन लें" दबाएँ।', 'Move to an open area and press "↻ Retry location".') + '</li></ol>');
}

/* ================= DAILY SESSION – one screen, mostly taps ================= */
function deriveSession(f, sec) {
  f.cards = (f.cards || []).slice(0, Math.max(0, f.periods));
  var sp = kpCardSplit(f.cards), los = [];
  f.cards.forEach(function (c) { if (c.lo && los.indexOf(c.lo) < 0) los.push(c.lo); });
  f.los = los; f.split = sp; f.hours = r1(f.periods * num(f.mpp) / 60);
  var th = 0, pr = 0; Object.keys(sp).forEach(function (k) { th += sp[k].th; pr += sp[k].pr; });
  f.stype = th + pr === 0 ? 'Revision' : th > 0 && pr > 0 ? 'Mixed' : pr > 0 ? 'Practical' : 'Theory';
  var tab = loTable(sec, f.id); f.loStatus = {}; f.done = f.done || {};
  los.forEach(function (id) { var x = sp[id]; if (x.th + x.pr <= 0) return; var m = tab.map[id]; f.loStatus[id] = f.done[id] ? 'Completed' : (m && m.n ? 'Continuing' : 'Started'); });
  Object.keys(f.done).forEach(function (id) { if (!f.loStatus[id]) delete f.done[id]; });
  f.ticks = (f.ticks || []).filter(function (t) { return los.indexOf(t.split('|')[0]) >= 0; });
}
function viewSession() {
  if (!isSetupDone()) return route('#setup');
  var pre = S._newSes || {}; S._newSes = null;
  var secs = mySections(), sec0 = (pre.secId && findSec(pre.secId)) || secs.filter(function (s) { return !entryFor(s, today()); })[0] || secs[0];
  var f = { id: newId('SES'), vt: S.user.uid, type: 'session', date: pre.date || today(), secId: sec0.id, held: true, periods: 1, mpp: sec0.mpp, cards: [], ticks: [], done: {}, presB: sec0.enB, presG: sec0.enG, remarks: '' };
  function fillCards(sec) {
    var tab = loTable(sec, f.id), sg = loSuggest(sec, tab), def = sg.going[0] || sg.next[0] || sg.unver[0] || '';
    while (f.cards.length < f.periods) {
      var prev = f.cards[f.cards.length - 1], x = def && tab.map[def];
      f.cards.push({ lo: prev ? prev.lo : def, t: prev ? prev.t : (x && x.thA >= x.plan.th - 0.05 && x.plan.pr > 0.05 ? 'pr' : 'th') });
    }
    f.cards = f.cards.slice(0, f.periods);
  }
  function loBtn(tab, i, id) {
    var x = id && tab.map[id];
    if (!x) return '<button type="button" class="lopick empty" data-clo="' + i + '">＋ ' + L('LO चुनें', 'Choose LO') + '</button>';
    return '<button type="button" class="lopick st-' + x.state + '" data-clo="' + i + '">' + loItem(x) + '<span class="lopick-chg">' + L('बदलें', 'Change') + ' ▾</span></button>';
  }
  function loBlock(sec, tab, id) {
    var x = tab.map[id], lo = x.lo, pl = x.plan, sp = f.split[id] || { th: 0, pr: 0, rev: 0 }, h = num(f.mpp) / 60, add = (sp.th + sp.pr) * h;
    var o = '<div class="meter"><b class="small">' + esc(loShort(lo)) + ': ' + esc(loText(lo)) + '</b>';
    if (sp.th + sp.pr <= 0) return o + '<p class="tiny muted">' + L('आज सिर्फ़ दोहराना – प्रगति नहीं बदलती।', 'Revision only – progress does not change.') + '</p></div>';
    o += '<div class="tiny">' + L('अब तक ', 'So far ') + r1(x.A) + ' / ' + r1(pl.ph) + L(' घं.', ' h') + ' <b>(+' + L('आज ', 'today ') + r1(add) + ')</b></div><div class="mbar"><i style="width:' + Math.min(100, pl.ph ? x.A / pl.ph * 100 : 0) + '%"></i><b style="left:' + Math.min(100, pl.ph ? x.A / pl.ph * 100 : 0) + '%;width:' + Math.min(100, pl.ph ? add / pl.ph * 100 : 0) + '%"></b></div>';
    var items = [];
    if (!lo.tt.length && !lo.pa.length) items.push([id + '|x|0', L('इस LO पर कार्य किया', 'Worked on this LO'), '']);
    if (sp.th > 0) lo.tt.forEach(function (t, j) { items.push([id + '|t|' + j, t, L('थ्योरी', 'theory')]); });
    if (sp.pr > 0) lo.pa.forEach(function (t, j) { items.push([id + '|p|' + j, t, L('प्रैक्टिकल', 'practical')]); });
    var pend = items.filter(function (it) { return !x.ticks[it[0]]; }), before = items.filter(function (it) { return x.ticks[it[0]]; });
    var chip = function (it) { return '<button type="button" class="tchip' + (f.ticks.indexOf(it[0]) >= 0 ? ' on' : '') + '" data-tick="' + esc(it[0]) + '">' + esc(it[1]) + (it[2] ? '<span class="tg">(' + it[2] + ')</span>' : '') + '</button>'; };
    o += '<p class="small" style="margin:8px 0 2px"><b>' + L('आज क्या कराया? (टैप करें)', 'What was done today? (tap)') + '</b></p>' + (pend.length ? pend.map(chip).join('') : '<p class="tiny muted">' + L('सब टॉपिक पहले हो चुके – जो आज दोहराया वह नीचे टैप करें।', 'All done earlier – tap what you repeated below.') + '</p>') +
      (before.length ? '<details' + (pend.length ? '' : ' open') + '><summary class="small muted">' + L('पहले हो चुके', 'Done earlier') + ' (' + before.length + ') ✓</summary>' + before.map(chip).join('') + '</details>' : '');
    var full = x.A + add >= pl.ph - 0.05;
    o += (full && !f.done[id] ? '<p class="tiny" style="color:var(--red)">⏱ ' + L('इस LO के तय घंटे पूरे हो रहे हैं – क्या यह पूरा हुआ?', 'Planned hours are reached – is this LO complete?') + '</p>' : '') +
      '<button type="button" class="btn ghost donebtn' + (f.done[id] ? ' on' : '') + '" data-done="' + id + '">' + (f.done[id] ? '✓ ' + L('यह LO पूरा हुआ (हटाने के लिए टैप)', 'LO completed (tap to undo)') : L('यह LO पूरा हुआ ✓', 'This LO is complete ✓')) + '</button></div>';
    return o;
  }
  function draw() {
    var sec = findSec(f.secId), t = today(), dates = [];
    for (var i = 0; i <= CFG.BACKDATE_DAYS; i++) dates.push(addDays(t, -i));
    if (f.held) { fillCards(sec); deriveSession(f, sec); }
    var tab = loTable(sec, f.id), n = 1;
    var h = '<h1>' + L('सत्र भरें', 'Fill session') + '</h1><div class="card">' +
      '<div class="q"><span class="stepno">' + (n++) + '</span>' + L('कक्षा', 'Class') + '</div>' + chipRow('sec', mySections().map(function (s) { return [s.id, L('कक्षा ', 'Class ') + s.cls + '-' + s.sec + ' · ' + s.jrName]; }), f.secId) +
      '<div class="q"><span class="stepno">' + (n++) + '</span>' + L('तारीख', 'Date') + '</div>' + chipRow('date', dates.map(function (d, k) { return [d, (k === 0 ? L('आज', 'Today') : k === 1 ? L('कल', 'Yesterday') : wday(d)) + ' ' + fmtDate(d).slice(0, 5), !!entryFor(sec, d)]; }), f.date) +
      (entryFor(sec, f.date) ? '<div class="alert err small" style="margin-top:6px">' + L('इस तारीख की एंट्री पहले से है', 'An entry already exists for this date') + '</div>' : '') +
      '<div class="q"><span class="stepno">' + (n++) + '</span>' + L('कक्षा हुई?', 'Was the class held?') + '</div><div class="seg" id="sHeld"><button type="button" data-v="1" class="' + (f.held ? 'on' : '') + '">✓ ' + L('हाँ', 'Yes') + '</button><button type="button" data-v="0" class="' + (!f.held ? 'on' : '') + '">✕ ' + L('नहीं', 'No') + '</button></div>';
    if (!f.held) {
      h += '<div class="q"><span class="stepno">' + (n++) + '</span>' + L('क्यों नहीं हुई?', 'Why not held?') + '</div>' + chipRow('reason', NOT_HELD.map(function (r) { return [r[0], LL(r[1])]; }), f.reason) +
        '<div id="rOther" class="' + (f.reason === 'Other' ? '' : 'hidden') + '"><label>' + L('कारण लिखें', 'Write the reason') + '</label><input id="sReasonTxt" maxlength="100" value="' + esc(f.reasonOther || '') + '"></div>';
    } else {
      h += '<div class="q"><span class="stepno">' + (n++) + '</span>' + L('कितना समय पढ़ाया?', 'How much time was taught?') + '</div>' +
        '<div class="seg" id="sPer">' + [1, 2, 3, 4].map(function (k) { return '<button type="button" data-v="' + k + '" class="' + (f.periods === k ? 'on' : '') + '">' + k + ' ' + L('पीरियड', 'period') + '</button>'; }).join('') + '</div>' +
        '<div class="stp-row"><span class="lbl">' + L('मिनट / पीरियड', 'Minutes / period') + '</span>' + stepper('sMpp', f.mpp, 20, 90, 5) + '</div>' +
        '<p class="small" style="margin:0">= <b>' + (f.periods * f.mpp) + L(' मिनट', ' min') + ' (' + r1(f.periods * f.mpp / 60) + L(' घंटे', ' h') + ')</b></p>' +
        '<div class="q"><span class="stepno">' + (n++) + '</span>' + L('क्या पढ़ाया? (हर पीरियड का LO)', 'What was taught? (LO of each period)') + '</div>';
      f.cards.forEach(function (c, k) {
        h += '<div class="pcard"><b class="small">' + L('पीरियड ', 'Period ') + (k + 1) + '</b>' + loBtn(tab, k, c.lo) +
          '<div class="seg" data-ct="' + k + '" style="margin-top:6px">' + CARD_TYPES.map(function (t) { return '<button type="button" data-v="' + t[0] + '" class="' + (c.t === t[0] ? 'on' : '') + '">' + LL(t[1]) + '</button>'; }).join('') + '</div></div>';
      });
      f.los.forEach(function (id) { if (tab.map[id]) h += loBlock(sec, tab, id); });
      h += '<div class="q"><span class="stepno">' + (n++) + '</span>' + L('आज कितने छात्र उपस्थित?', 'How many students present today?') + '</div>' +
        '<div class="stp-row"><span class="lbl">👦 ' + L('बालक', 'Boys') + ' <span class="tiny muted">/ ' + sec.enB + '</span></span>' + stepper('sPB', f.presB, 0, sec.enB) + '</div>' +
        '<div class="stp-row"><span class="lbl">👧 ' + L('बालिका', 'Girls') + ' <span class="tiny muted">/ ' + sec.enG + '</span></span>' + stepper('sPG', f.presG, 0, sec.enG) + '</div>' +
        '<p class="small" style="margin:0">' + L('कुल उपस्थित: ', 'Total present: ') + '<b id="sTot">' + (f.presB + f.presG) + ' / ' + (sec.enB + sec.enG) + '</b></p>';
    }
    h += '<details style="margin-top:12px"' + (f.remarks ? ' open' : '') + '><summary class="small">＋ ' + L('टिप्पणी (वैकल्पिक)', 'Remarks (optional)') + '</summary><textarea id="sRem" maxlength="200">' + esc(f.remarks) + '</textarea></details>' +
      '<div class="submit-bar"><button class="btn teal" id="sSubmit">✓ ' + L('जमा करें', 'Submit') + '</button></div></div>';
    render(h);
    bind(sec);
  }
  function collect() {
    var r = $('#sRem'); f.remarks = r ? r.value.trim() : f.remarks;
    var ro = $('#sReasonTxt'); if (ro) f.reasonOther = ro.value.trim();
    var m = $('#sMpp'); if (m) f.mpp = Math.max(20, Math.min(90, num(m.value, f.mpp)));
    var b = $('#sPB'), g = $('#sPG'); if (b) f.presB = num(b.value); if (g) f.presG = num(g.value);
  }
  function bind(sec) {
    var main = $('#main');
    bindChipRow(main, 'sec', function (v) { collect(); var s = findSec(v); f.secId = v; f.cards = []; f.ticks = []; f.done = {}; f.mpp = s.mpp; f.presB = s.enB; f.presG = s.enG; f.periods = 1; ensureCurriculum(s.jr).then(draw); });
    bindChipRow(main, 'date', function (v) { collect(); f.date = v; draw(); });
    $$('#sHeld button').forEach(function (b) { b.onclick = function () { collect(); f.held = b.dataset.v === '1'; draw(); }; });
    if (!f.held) { bindChipRow(main, 'reason', function (v) { f.reason = v; $('#rOther').classList.toggle('hidden', v !== 'Other'); }); }
    else {
      $$('#sPer button').forEach(function (b) { b.onclick = function () { collect(); f.periods = Number(b.dataset.v); draw(); }; });
      bindSteppers(main, function (id) { collect(); if (id === 'sMpp') draw(); else $('#sTot').textContent = (f.presB + f.presG) + ' / ' + (sec.enB + sec.enG); });
      $$('[data-clo]').forEach(function (btn) {
        btn.onclick = function () {
          collect(); var k = +btn.dataset.clo;
          pickLo(loTable(sec, f.id), f.cards[k].lo).then(function (v) { if (!v) return; var x = loTable(sec, f.id).map[v]; f.cards[k].lo = v; if (x && x.verified) f.cards[k].t = 'rev'; draw(); });
        };
      });
      $$('[data-ct]').forEach(function (g) { $$('button', g).forEach(function (b) { b.onclick = function () { collect(); f.cards[+g.dataset.ct].t = b.dataset.v; draw(); }; }); });
      $$('[data-tick]').forEach(function (b) { b.onclick = function () { var v = b.dataset.tick, i = f.ticks.indexOf(v); if (i >= 0) f.ticks.splice(i, 1); else f.ticks.push(v); b.classList.toggle('on', i < 0); }; });
      $$('[data-done]').forEach(function (b) { b.onclick = function () { collect(); var id = b.dataset.done; if (f.done[id]) delete f.done[id]; else f.done[id] = true; draw(); }; });
    }
    $('#sSubmit').onclick = function () { collect(); var s = findSec(f.secId); if (f.held) deriveSession(f, s); validateSession(f, s); };
  }
  ensureCurriculum(sec0.jr).then(draw, function () { render('<div class="alert err">' + L('पाठ्यक्रम लोड नहीं हुआ – एक बार इंटरनेट चालू करके ऐप खोलें।', 'Curriculum did not load – open the app once with internet.') + '</div>'); });
}

/* validation – same rule codes as Kaushal Pragati (V = must fix, W = warning) */
function validateSession(f, sec) {
  var e = [], w = [], minD = addDays(today(), -CFG.BACKDATE_DAYS);
  f.enB = num(sec.enB); f.enG = num(sec.enG); f.enrolled = f.enB + f.enG; f.present = f.held ? num(f.presB) + num(f.presG) : 0;
  if (!f.date || f.date > today() || f.date < minD) e.push(L('तारीख आज या पिछले ' + CFG.BACKDATE_DAYS + ' दिनों की ही हो सकती है (V1)', 'Date must be today or within the last ' + CFG.BACKDATE_DAYS + ' days (V1)'));
  if (entryFor(sec, f.date)) e.push(L('इस कक्षा की इस तारीख की एंट्री पहले से है (V4) – बदलनी हो तो "मेरी एंट्री" में पुरानी Void करें', 'An entry for this class and date already exists (V4) – void the old one in "My entries" to change it'));
  if (f.held && f.date === today() && !checkinToday()) e.push(L('पहले आज का Check-in (सेल्फ़ी + लोकेशन) करें', 'First do today\'s check-in (selfie + location)'));
  if (!f.held) {
    if (!f.reason) e.push(L('कक्षा न होने का कारण चुनें', 'Choose why the class was not held'));
    if (f.reason === 'Other' && !f.reasonOther) e.push(L('अन्य कारण लिखें', 'Write the other reason'));
    f.periods = 0; f.hours = 0; f.cards = []; f.los = []; f.split = {}; f.stype = ''; f.ticks = []; f.done = {}; f.loStatus = {}; f.presB = 0; f.presG = 0;
  } else {
    if (!(f.periods >= 1)) e.push(L('पीरियड संख्या चुनें', 'Choose periods'));
    if (f.periods > sec.ppw) e.push(L('पीरियड कक्षा के साप्ताहिक पीरियड (' + sec.ppw + ') से अधिक (V5)', 'Periods exceed the weekly periods of the class (' + sec.ppw + ') (V5)'));
    if (!(f.present >= 1)) e.push(L('कम से कम 1 छात्र उपस्थित होना चाहिए (V6)', 'At least 1 student must be present (V6)'));
    if (f.presB > sec.enB || f.presG > sec.enG) e.push(L('उपस्थित छात्र नामांकन से अधिक नहीं हो सकते (V13)', 'Present cannot be more than enrolled (V13)'));
    if (f.cards.some(function (c) { return !c.lo; })) e.push(L('हर पीरियड का LO चुनें (V7)', 'Choose the LO for every period (V7)'));
    var tab = loTable(sec, f.id);
    f.los.forEach(function (id) {
      var x = tab.map[id], sp = f.split[id] || {}; if (!x) return;
      var teach = sp.th + sp.pr > 0;
      if (x.verified && teach) e.push(loShort(x.lo) + ': ' + L('यह LO सत्यापित-पूर्ण है – इसके पीरियड में "दोहराना" चुनें (V9)', 'this LO is verified-complete – choose "Revision" for its period (V9)'));
      if (sp.rev > 0 && !x.n && !teach) e.push(loShort(x.lo) + ': ' + L('यह LO अभी पढ़ाया ही नहीं गया – दोहराना नहीं हो सकता', 'not taught yet – cannot be a revision'));
      if (teach && !f.ticks.some(function (t) { return t.indexOf(id + '|') === 0; })) e.push(loShort(x.lo) + ': ' + L('"आज क्या कराया?" में कम से कम 1 टॉपिक टैप करें (V10)', 'tap at least 1 topic in "What was done today?" (V10)'));
    });
    var after = loTable(sec, f.id, Object.assign({}, f, { status: 'submitted' }));
    f.los.forEach(function (id) {
      var x = after.map[id], sp = f.split[id] || {}; if (!x || sp.th + sp.pr <= 0) return;
      if (f.done[id] && x.whyCodes) w.push('W1 ' + loShort(x.lo) + ': ' + L('पूरा चुना, पर सत्यापन अधूरा रहेगा – ', 'marked complete, but verification stays incomplete – ') + x.why.join('; '));
      var earlier = after.order.filter(function (oid) { var y = after.map[oid]; return y.lo.p === x.lo.p && y.lo.u < x.lo.u && y.n === 0; });
      if (earlier.length && tab.map[id].n === 0) w.push('W2 ' + loShort(x.lo) + ': ' + L('पिछली इकाई अभी शुरू नहीं हुई', 'earlier unit not started'));
      if (x.full) w.push('W5 ' + loShort(x.lo) + ': ' + L('तय घंटे पूरे (' + r1(x.A) + '/' + x.plan.ph + ' घं.) – पूरा हुआ हो तो "यह LO पूरा हुआ ✓" दबाएँ', 'planned hours done (' + r1(x.A) + '/' + x.plan.ph + ' h) – press "This LO is complete" if it is'));
      if (x.plan.needPr && !(sp.pr > 0) && x.theoryStreak >= RULES.w4_theory_streak) w.push('W4 ' + loShort(x.lo) + ': ' + L('प्रैक्टिकल भाग बाकी (' + RULES.w4_theory_streak + ' सत्र सिर्फ़ थ्योरी)', 'practical part pending (' + RULES.w4_theory_streak + ' theory-only sessions)'));
    });
    if (f.enrolled && f.present < RULES.attendance_warn_pct / 100 * f.enrolled) w.push('W3 ' + L('आज उपस्थिति ' + RULES.attendance_warn_pct + '% से कम', 'Attendance below ' + RULES.attendance_warn_pct + '% today'));
  }
  f.late = f.date < today() || new Date().getHours() >= CFG.LATE_HOUR;
  if (f.late) w.push('W7 ' + L('देर से एंट्री के रूप में दर्ज होगी', 'Will be recorded as a late entry'));
  if (e.length) return alertBox(L('कृपया सुधारें', 'Please fix'), '<div class="alert err">' + e.map(esc).join('<br>') + '</div>');
  var m = num(f.mpp), sum = '<div class="small" style="background:var(--pearl);border-radius:8px;padding:8px;margin-bottom:8px"><b>' + esc(secLabel(sec)) + '</b> · ' + wday(f.date) + ' ' + fmtDate(f.date) + '<br>' +
    (f.held ? f.periods + L(' पीरियड × ', ' period(s) × ') + m + L(' मि.', ' min') + ' = ' + f.hours + L(' घं.', ' h') + '<br>' + f.los.map(function (id) { var sp = f.split[id], lo = after.map[id].lo; return esc(loShort(lo)) + ': ' + (sp.th ? L('थ्योरी ', 'theory ') + Math.round(sp.th * m) + L(' मि. ', ' min ') : '') + (sp.pr ? L('प्रैक्टिकल ', 'practical ') + Math.round(sp.pr * m) + L(' मि. ', ' min ') : '') + (sp.rev ? L('दोहराना ', 'revision ') + Math.round(sp.rev * m) + L(' मि.', ' min') : '') + (f.done[id] ? ' · <b>' + L('पूरा ✓', 'complete ✓') + '</b>' : ''); }).join('<br>') + '<br>' + L('उपस्थित: बालक ', 'Present: boys ') + f.presB + L(', बालिका ', ', girls ') + f.presG + ' (' + f.present + '/' + f.enrolled + ')'
      : L('नहीं हुई – ', 'Not held – ') + esc(f.reason === 'Other' ? f.reasonOther : LL(NOT_HELD.filter(function (r) { return r[0] === f.reason; })[0][1]))) + '</div>';
  var w2 = w.filter(function (x, i) { return w.indexOf(x) === i; });
  confirmBox(L('जमा करें?', 'Submit?'), sum + (w2.length ? '<div class="alert">' + w2.map(esc).join('<br>') + '</div>' : '') + '<p class="tiny muted">' + L('जमा करने के बाद बदल नहीं सकते; गलती हो तो Void करके दोबारा भरें।', 'After submit it cannot be edited; if wrong, void it and fill again.') + '</p>', L('हाँ, जमा करें', 'Yes, submit'), 'teal').then(function (ok) {
    if (!ok) return;
    Object.assign(f, { udise: S.profile.udise, jr: sec.jr, jrName: sec.jrName, cls: sec.cls, sec: sec.sec, warnings: w2, status: 'submitted', sync: 'pending', created: new Date().toISOString(), submittedAt: Date.now(), appVer: CFG.APP_VERSION, devId: deviceId() });
    saveForm(f).then(function () { return enqueue({ kind: 'record', ref: { store: 'forms', id: f.id } }); }).then(function () {
      toast(L('जमा हुआ ✓', 'Submitted ✓'));
      var next = mySections().filter(function (s) { return !entryFor(s, f.date); })[0];
      if (!next) return route('#home');
      confirmBox('✅ ' + L('जमा हुआ', 'Submitted'), '<p>' + L('अगली कक्षा: ', 'Next class: ') + '<b>' + esc(secLabel(next)) + '</b> (' + fmtDate(f.date) + ')</p>', L('अगली कक्षा भरें →', 'Fill next class →'), 'teal').then(function (go) {
        if (!go) return route('#home');
        S._newSes = { secId: next.id, date: f.date }; viewSession();
      });
    });
  });
}

/* ---------- LO picker (from Kaushal Pragati): going / next / all by unit, colour = status ---------- */
var LO_ST_ICON = { verified: '✓', claimed: '◉', going: '◑', started: '◔', not: '○' };
function loItem(x) {
  var lo = x.lo, pl = x.plan;
  return '<span class="lo-dot st-' + x.state + '">' + LO_ST_ICON[x.state] + '</span><span class="lo-txt"><span class="lo-unit">' + esc(loShort(lo)) + ' · ' + L('इकाई ', 'Unit ') + lo.u + ': ' + esc(lo.un || '') + '</span>' +
    '<span class="lo-name">' + esc(loText(lo)) + '</span><span class="lo-meta">' + stateLabel(x.state) + ' · ' + r1(x.A) + '/' + r1(pl.ph) + L(' घं.', ' h') + '</span></span>';
}
function pickLo(tab, current) {
  return new Promise(function (res) {
    var sg = loSuggest(null, tab), shown = {};
    function item(id) { shown[id] = 1; return '<button type="button" class="lo-opt st-' + tab.map[id].state + (id === current ? ' sel' : '') + '" data-pick="' + id + '">' + loItem(tab.map[id]) + '</button>'; }
    var h = '<div class="lo-sheet"><div class="row between"><h2 style="margin:0">' + L('LO चुनें', 'Choose LO') + '</h2><button class="btn ghost sm" id="lpX">✕</button></div>' +
      '<input id="lpQ" placeholder="🔍 ' + L('LO / इकाई खोजें', 'Search LO / unit') + '" style="margin:8px 0"><div id="lpList">';
    if (sg.going.length) h += '<div class="lo-head going">◑ ' + L('जारी LO', 'LOs going on') + '</div>' + sg.going.map(item).join('');
    var nx = sg.next.filter(function (id) { return !shown[id]; }); if (nx.length) h += '<div class="lo-head next">→ ' + L('अगला LO', 'Next LO') + '</div>' + nx.map(item).join('');
    if (sg.unver.length) h += '<div class="lo-head unver">◉ ' + L('पूर्ण चुने, सत्यापन बाकी', 'Marked complete, verification pending') + '</div>' + sg.unver.map(item).join('');
    h += '<details><summary class="lo-head">' + L('सभी LO – इकाई-वार', 'All LOs – by unit') + ' ▾</summary>';
    var lastU = '';
    tab.order.forEach(function (id) {
      var lo = tab.map[id].lo, k = lo.p + '-' + lo.u;
      if (k !== lastU) { lastU = k; h += '<div class="lo-unit-h">' + esc('Part ' + lo.p + ' · ' + L('इकाई ', 'Unit ') + lo.u + ': ' + (lo.un || '')) + '</div>'; }
      h += '<button type="button" class="lo-opt st-' + tab.map[id].state + (id === current ? ' sel' : '') + '" data-pick="' + id + '">' + loItem(tab.map[id]) + '</button>';
    });
    h += '</details></div></div>';
    modal(h, function (b) {
      $('#modalBox').classList.add('sheet');
      $('#lpX', b).onclick = function () { closeModal(); res(null); };
      $$('[data-pick]', b).forEach(function (x) { x.onclick = function () { closeModal(); res(x.dataset.pick); }; });
      $('#lpQ', b).oninput = function () {
        var q = this.value.trim().toLowerCase(); if (q) $('details', b).open = true;
        $$('#lpList .lo-opt', b).forEach(function (x) { x.style.display = !q || x.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none'; });
        $$('#lpList .lo-head:not(summary), #lpList .lo-unit-h', b).forEach(function (x) { x.style.display = q ? 'none' : ''; });
      };
    });
  });
}

/* ================= MY ENTRIES (view + void) ================= */
function viewEntries() {
  if (!isSetupDone()) return route('#setup');
  var list = S.forms.filter(function (f) { return f.type === 'session' && f.status !== 'draft'; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.submittedAt || 0) - (a.submittedAt || 0); });
  var h = '<h1>' + L('मेरी एंट्री', 'My entries') + '</h1>';
  if (!list.length) h += '<div class="card"><p class="muted">' + L('अभी कोई एंट्री नहीं।', 'No entries yet.') + '</p></div>';
  else h += '<div class="card">' + list.slice(0, 120).map(function (f) {
    var sec = findSec(f.secId);
    return '<div class="ent' + (f.status === 'void' ? ' void' : '') + '" data-id="' + f.id + '"><div class="d">' + fmtDate(f.date).slice(0, 5) + '<small>' + wday(f.date) + '</small></div><div class="grow"><b class="small">' + esc(sec ? L('कक्षा ', 'Class ') + sec.cls + '-' + sec.sec + ' · ' + sec.jrName : f.jrName) + '</b>' +
      '<div class="tiny muted">' + (f.held ? f.periods + L(' पीरियड · ', ' period(s) · ') + f.hours + L(' घं. · ', ' h · ') + (f.los || []).length + ' LO · ' + f.present + L(' उपस्थित', ' present') : L('नहीं हुई', 'Not held')) + '</div></div>' +
      '<span class="badge ' + (f.status === 'void' ? 'void' : f.sync === 'synced' ? 'synced' : 'pending') + '">' + (f.status === 'void' ? 'Void' : f.sync === 'synced' ? 'Synced' : L('बाकी', 'Pending')) + '</span></div>';
  }).join('') + '</div>';
  render(h);
  $$('[data-id]').forEach(function (r) { r.onclick = function () { entryDetail(r.dataset.id); }; });
}
function entryDetail(id) {
  var f = S.forms.filter(function (x) { return x.id === id; })[0], sec = findSec(f.secId), cur = sec && S.cur[sec.jr];
  var loName = function (lid) { var lo = cur && cur.los.filter(function (l) { return l.id === lid; })[0]; return lo ? loShort(lo) + ' ' + loText(lo) : lid; };
  var m = num(f.mpp);
  modal('<h2>' + esc(sec ? secLabel(sec) : f.jrName) + '</h2><p class="small muted">' + wday(f.date) + ' ' + fmtDate(f.date) + ' · ' + L('जमा: ', 'Submitted: ') + fmtDT(f.submittedAt || f.created) + (f.late ? ' · ' + L('देर से', 'late') : '') + '</p>' +
    (f.status === 'void' ? '<div class="alert err">Void: ' + esc(f.voidReason) + '</div>' : '') +
    (f.held ? '<p class="small">' + f.periods + L(' पीरियड × ', ' period(s) × ') + m + L(' मि. = ', ' min = ') + f.hours + L(' घं.', ' h') + '</p>' +
      (f.los || []).map(function (lid) { var sp = f.split[lid] || {}; return '<div class="lo-row small"><b>' + esc(loName(lid)) + '</b><div class="tiny muted">' + (sp.th ? L('थ्योरी ', 'theory ') + Math.round(sp.th * m) + L(' मि. ', ' min ') : '') + (sp.pr ? L('प्रैक्टिकल ', 'practical ') + Math.round(sp.pr * m) + L(' मि. ', ' min ') : '') + (sp.rev ? L('दोहराना ', 'revision ') + Math.round(sp.rev * m) + L(' मि. ', ' min ') : '') + '· ' + esc((f.loStatus || {})[lid] || '') + ' · ' + f.ticks.filter(function (t) { return t.indexOf(lid + '|') === 0; }).length + L(' टॉपिक', ' topics') + '</div></div>'; }).join('') +
      '<p class="small">' + L('उपस्थित: बालक ', 'Present: boys ') + f.presB + L(', बालिका ', ', girls ') + f.presG + ' (' + f.present + '/' + f.enrolled + ')</p>'
      : '<p class="small">' + L('नहीं हुई – ', 'Not held – ') + esc(f.reason === 'Other' ? f.reasonOther : LL((NOT_HELD.filter(function (r) { return r[0] === f.reason; })[0] || ['', f.reason + '|' + f.reason])[1])) + '</p>') +
    (f.remarks ? '<p class="small">' + L('टिप्पणी: ', 'Remarks: ') + esc(f.remarks) + '</p>' : '') +
    ((f.warnings || []).length ? '<div class="alert small">' + f.warnings.map(esc).join('<br>') + '</div>' : '') +
    '<div class="btns"><button class="btn ghost" id="eX">' + L('बंद करें', 'Close') + '</button>' + (f.status !== 'void' ? '<button class="btn red" id="eVoid">Void</button>' : '') + '</div>', function (b) {
    $('#eX', b).onclick = closeModal;
    var v = $('#eVoid', b); if (v) v.onclick = function () {
      promptBox(L('यह एंट्री Void करें?', 'Void this entry?'), L('कारण लिखें (गलती क्या थी)', 'Write the reason (what was wrong)'), RULES.min_void_reason_chars).then(function (reason) {
        if (!reason) return;
        f.status = 'void'; f.voidReason = reason; f.voidedAt = Date.now();
        saveForm(f).then(function () { return enqueue({ kind: 'record', record: { id: 'void-' + f.id, type: 'void', target: 'session', targetId: f.id, reason: reason, created: new Date().toISOString() } }); })
          .then(function () { toast(L('Void हुआ – अब सही एंट्री दोबारा भरें', 'Voided – now fill the correct entry')); var d = f.date; if (d >= addDays(today(), -CFG.BACKDATE_DAYS)) { S._newSes = { secId: f.secId, date: d }; route('#session'); } else viewEntries(); });
      });
    };
  });
}

/* ================= PROGRESS (per class, by unit) ================= */
function viewProgress() {
  if (!isSetupDone()) return route('#setup');
  var h = '<h1>' + L('पाठ्यक्रम प्रगति', 'Course progress') + '</h1>';
  mySections().forEach(function (s) {
    var p = secProgress(s); if (!p) return;
    var c = p.core, ses = sessionsOf(s), held = ses.filter(function (f) { return f.held; }), pres = 0, poss = 0;
    held.forEach(function (f) { pres += num(f.present); poss += num(f.enrolled); });
    h += '<div class="card"><div class="row between"><b>' + esc(secLabel(s)) + '</b><b style="font-size:1.2rem">' + p.pct + '%</b></div>' + bar(p.pct) +
      '<div class="grid3" style="margin-top:10px"><div class="kpi"><div class="v">' + r1(c.thU) + '<small class="tiny">/' + r1(c.thP) + '</small></div><div class="l">' + L('थ्योरी घं.', 'Theory h') + '</div></div>' +
      '<div class="kpi gold"><div class="v">' + r1(c.prU) + '<small class="tiny">/' + r1(c.prP) + '</small></div><div class="l">' + L('प्रैक्टिकल घं.', 'Practical h') + '</div></div>' +
      '<div class="kpi blue"><div class="v">' + held.length + '</div><div class="l">' + L('सत्र हुए', 'Sessions held') + (poss ? ' · ' + pct(pres, poss) + '% ' + L('उप.', 'att.') : '') + '</div></div></div>' +
      '<p class="tiny muted" style="margin:8px 0 0">LO: ' + ['v', 'c', 'g', 's', 'n'].map(function (k) { return '<span class="badge ' + ST_NAME[k] + '">' + stateLabel(ST_NAME[k]) + ' ' + c.cnt[k] + '</span>'; }).join(' ') + '</p>' +
      '<details style="margin-top:6px"><summary class="small">' + L('इकाई-वार देखें', 'See by unit') + '</summary>' + kpUnits(p.tab).map(function (u) {
        return '<div class="unit"><div class="row between small"><span>Part ' + u.part + ' · ' + L('इकाई ', 'Unit ') + u.u + ': ' + esc(u.name) + '</span><b>' + u.pct + '%</b></div>' + bar(u.pct, u.status === 'v' ? '' : 'gold') +
          '<div class="tiny muted">' + u.ids.map(function (id) { var x = p.tab.map[id]; return '<span title="' + esc(loText(x.lo)) + '">' + LO_ST_ICON[x.state] + ' ' + esc(loShort(x.lo)) + '</span>'; }).join(' · ') + '</div></div>';
      }).join('') + '</details></div>';
  });
  render(h + '<p class="tiny muted center">✓ ' + L('सत्यापित', 'verified') + ' · ◉ ' + L('पूर्ण-असत्यापित', 'claimed') + ' · ◑ ' + L('जारी', 'going') + ' · ◔ ' + L('शुरू', 'started') + ' · ○ ' + L('शुरू नहीं', 'not started') + '</p>');
}

/* ================= MENU ================= */
function openMenu() {
  if (!LOGGED_IN) return;
  modal('<h2>' + esc((S.profile && S.profile.name) || S.user.name) + '</h2><p class="small muted">' + esc(S.user.uid) + (S.profile ? ' · ' + esc(S.profile.school) : '') + '</p>' +
    '<button class="btn ghost block" id="mnSync" style="margin-top:8px">↻ ' + L('अभी sync करें', 'Sync now') + ' (' + S.outbox.length + ' ' + L('बाकी', 'pending') + ')</button>' +
    '<button class="btn ghost block" id="mnSetup" style="margin-top:8px">🏫 ' + L('मेरी जानकारी / कक्षाएँ बदलें', 'Edit my details / classes') + '</button>' +
    '<button class="btn ghost block" id="mnTheme" style="margin-top:8px">🌓 ' + L('डार्क / लाइट मोड', 'Dark / light mode') + '</button>' +
    '<button class="btn red block" id="mnOut" style="margin-top:8px">⎋ ' + L('लॉगआउट', 'Log out') + '</button>' +
    '<p class="tiny muted center" style="margin-top:12px">' + L('संस्करण ', 'Version ') + CFG.APP_VERSION + (S.lastSync ? ' · ' + L('अंतिम sync ', 'last sync ') + fmtDT(S.lastSync) : '') + (S.user.demo ? ' · DEMO' : '') + '</p>', function (b) {
    $('#mnSync', b).onclick = function () { closeModal(); syncNow(true); };
    $('#mnSetup', b).onclick = function () { closeModal(); route('#setup'); };
    $('#mnTheme', b).onclick = function () { var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; localStorage.setItem('vct_theme', t); document.documentElement.setAttribute('data-theme', t); closeModal(); };
    $('#mnOut', b).onclick = logout;
  });
}

/* ================= ROUTER & START ================= */
function curTab() { return (location.hash || '#home').slice(1).split('/')[0]; }
function route(h) { if (location.hash === h) handleRoute(); else location.hash = h; }
function handleRoute() {
  if (!LOGGED_IN) return;
  var t = curTab();
  $('#bottomnav').classList.toggle('hidden', !isSetupDone() || t === 'session' || t === 'checkin');
  $$('#bottomnav a').forEach(function (a) { a.classList.toggle('active', a.dataset.tab === t); });
  closeModal();
  ({ home: viewHome, setup: viewSetup, checkin: viewCheckin, session: viewSession, entries: viewEntries, progress: viewProgress }[t] || viewHome)();
}
function start() {
  document.documentElement.setAttribute('data-theme', localStorage.getItem('vct_theme') || 'light');
  applyStaticLang();
  $('#langBtn').onclick = function () { LANG = LANG === 'hi' ? 'en' : 'hi'; localStorage.setItem('vct_lang', LANG); applyStaticLang(); if (LOGGED_IN) handleRoute(); else viewLogin(); };
  $('#menuBtn').onclick = openMenu;
  $('#syncBtn').onclick = function () { if (S.authError) return logout(); syncNow(true); };
  window.addEventListener('hashchange', handleRoute);
  window.addEventListener('online', function () { updateTopbar(); syncNow(); });
  window.addEventListener('offline', updateTopbar);
  setInterval(function () { if (S.outbox.length) syncNow(); }, 5 * 60000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () {});
  DB.open().then(loadState).then(loadStatic).then(function () { return kvGet('session'); }).then(function (on) {
    updateTopbar();
    if (S.user && on && (S.user.demo || Date.now() - (S.user.lastOnline || 0) < CFG.OFFLINE_LOGIN_DAYS * 864e5)) {
      LOGGED_IN = true;
      return ensureAllCurricula().catch(function () {}).then(function () { if (!location.hash || location.hash === '#') location.hash = isSetupDone() ? '#home' : '#setup'; handleRoute(); syncNow(); });
    }
    viewLogin();
  }).catch(function (e) { render('<div class="alert err">' + L('ऐप शुरू नहीं हो सका: ', 'App could not start: ') + esc(e.message || e) + '</div>'); });
}
start();
