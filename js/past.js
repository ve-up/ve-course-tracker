/* ================= v2.3 PAST RECORD (पिछला रिकॉर्ड) =================
 * Temporary page, open only between RULES.past_open and RULES.past_close (Admin). The VT fills each class month by month
 * (RULES.past_from … RULES.past_to): days taught (0 → reason from the "not held" list), then units → LOs → topics.
 * Each month is the status "as on the last day of that month"; the next month opens pre-filled and cannot go backwards.
 * Stored as a form { type:'past', id:'PST-<class>-<yyyy-mm>' } – stats.js turns it into one synthetic session per month. */
var PAST_MON = ['जनवरी|January', 'फ़रवरी|February', 'मार्च|March', 'अप्रैल|April', 'मई|May', 'जून|June', 'जुलाई|July', 'अगस्त|August', 'सितंबर|September', 'अक्टूबर|October', 'नवंबर|November', 'दिसंबर|December'];
function pastOpen() { var t = today(); return !!(RULES.past_open && RULES.past_close && t >= String(RULES.past_open) && t <= String(RULES.past_close)); }
function pastMonths() {
  var a = String(RULES.past_from || '2026-04'), b = String(RULES.past_to || '2026-12'), out = [], y = Number(a.slice(0, 4)), m = Number(a.slice(5, 7));
  for (var k = 0; k < 24; k++) { var ym = y + '-' + (m < 10 ? '0' : '') + m; if (ym > b) break; out.push(ym); m++; if (m > 12) { m = 1; y++; } }
  return out;
}
function monName(ym) { return LL(PAST_MON[Number(ym.slice(5, 7)) - 1]) + ' ' + ym.slice(0, 4); }
function pastRec(sec, ym) { return pastOf(sec).filter(function (f) { return f.month === ym; })[0]; }
function pastMaxDays(ym) {   // Admin working days of that month, else Mon–Sat
  var wd = RULES.workdays || {}; if (wd[ym] !== undefined && wd[ym] !== '' && !isNaN(Number(wd[ym]))) return Number(wd[ym]);
  var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)), n = new Date(y, m, 0).getDate(), c = 0;
  for (var d = 1; d <= n; d++) if (new Date(y, m - 1, d).getDay() !== 0) c++;
  return c;
}
function pastProgress(sec) { var ms = pastMonths(), done = ms.filter(function (m) { return pastRec(sec, m); }).length; return { done: done, total: ms.length }; }
function pastSecs() { return mySections().filter(function (s) { return S.cur[s.jr] && losOf(s).length; }); }

/* Home card (only while the window is open) */
function pastHomeCard() {
  if (!pastOpen()) return '';
  var secs = pastSecs(); if (!secs.length) return '';
  return '<div class="past-card"><div class="row between"><b>📜 ' + L('पिछला रिकॉर्ड (अप्रैल–दिसंबर)', 'Past record (April–December)') + '</b>' + qh('past') + '</div>' +
    '<p class="small" style="margin:4px 0 8px">' + L('हर कक्षा का महीने-वार रिकॉर्ड ' + fmtDate(RULES.past_close) + ' तक भरें। उसके बाद यह पेज बंद हो जाएगा।', 'Fill each class month by month by ' + fmtDate(RULES.past_close) + '. The page closes after that.') + '</p>' +
    secs.map(function (s) { var p = pastProgress(s); return '<button class="btn ' + (p.done === p.total ? 'ghost' : '') + ' block" data-past="' + s.id + '" style="margin-top:6px">' + esc(L('कक्षा ', 'Class ') + s.cls + ' · ' + s.jrName) + ' – ' + p.done + '/' + p.total + L(' महीने', ' months') + (p.done === p.total ? ' ✓' : '') + '</button>'; }).join('') + '</div>';
}
function bindPastHome() { $$('[data-past]').forEach(function (b) { b.onclick = function () { S._pastSec = b.dataset.past; S._pastMon = null; route('#past'); }; }); }

/* status helpers */
function pUnits(los) { var U = {}, keys = []; los.forEach(function (l) { var k = l.p + '-' + l.u; if (!U[k]) { U[k] = { k: k, p: l.p, u: l.u, name: l.un || '', los: [] }; keys.push(k); } U[k].los.push(l); }); return keys.map(function (k) { return U[k]; }); }
function pUnitState(u, lo) { var n = 0, d = 0; u.los.forEach(function (l) { var s = (lo[l.id] || {}).s || 'n'; if (s === 'd') d++; else if (s === 'n') n++; }); return d === u.los.length ? 'd' : n === u.los.length ? 'n' : 'p'; }
function pRank(s) { return s === 'd' ? 2 : s === 'p' ? 1 : 0; }

function viewPast() {
  if (!pastOpen()) { render(formHead(L('पिछला रिकॉर्ड', 'Past record')) + '<div class="alert">' + L('यह पेज ' + fmtDate(RULES.past_open || '') + ' से ' + fmtDate(RULES.past_close || '') + ' तक ही खुला था।', 'This page was open only from ' + fmtDate(RULES.past_open || '') + ' to ' + fmtDate(RULES.past_close || '') + '.') + '</div>'); return; }
  var secs = pastSecs(); if (!secs.length) return route('#home');
  var sec = secs.filter(function (s) { return s.id === S._pastSec; })[0] || secs[0], months = pastMonths(), los = losOf(sec), units = pUnits(los);
  var firstOpen = months.filter(function (m) { return !pastRec(sec, m); })[0];
  var ym = S._pastMon && months.indexOf(S._pastMon) >= 0 ? S._pastMon : (firstOpen || months[months.length - 1]);
  var idx = months.indexOf(ym), prevM = idx > 0 ? months[idx - 1] : null, prev = prevM ? pastRec(sec, prevM) : null, mine = pastRec(sec, ym);
  if (idx > 0 && !prev) { S._pastMon = firstOpen; return viewPast(); }   // months go in order
  var base = JSON.parse(JSON.stringify((mine || prev || {}).lo || {})), floor = prev ? prev.lo || {} : {};
  var f = { days: mine ? mine.days : '', reason: mine ? mine.reason : '', reasonOther: mine ? mine.reasonOther || '' : '', lo: base, open: {}, dirty: false };
  units.forEach(function (u) { if (pUnitState(u, f.lo) === 'p') f.open[u.k] = true; });
  var maxD = pastMaxDays(ym);

  function stOf(id) { return (f.lo[id] || {}).s || 'n'; }
  function minOf(id) { return (floor[id] || {}).s || 'n'; }
  function setLo(l, s) {
    var x = f.lo[l.id] = f.lo[l.id] || {}, fl = floor[l.id] || {};
    x.s = s;
    if (s === 'p') { x.tt = x.tt || (fl.tt || []).slice(); x.pa = x.pa || (fl.pa || []).slice(); }
    if (s !== 'p') { delete x.tt; delete x.pa; delete x.tp; delete x.pp; }
  }
  function calc() {   // hours per LO (cumulative) + this month's LO hours vs the days entered
    var byId = {}; los.forEach(function (l) { byId[l.id] = l; });
    Object.keys(f.lo).forEach(function (id) { var l = byId[id], x = f.lo[id]; if (!l) return; var h = vctPastHours(l, x); x.th = Math.round(h.th * 100) / 100; x.pr = Math.round(h.pr * 100) / 100; x.u = l.p + '-' + l.u; x.nt = (l.tt || []).length; x.np = (l.pa || []).length; });
    var recs = pastOf(sec).filter(function (r) { return r.month < ym; }).concat([{ month: ym, lo: f.lo }]);
    var ss = vctPastSessions(sec, los, recs), me = ss[ss.length - 1];
    return vctPastCheck(me ? me.loH : 0, f.days, sec.mpp, RULES);
  }
  function seg3(key, cur, min) {
    var o = [['d', '✓ ' + L('पूरा', 'Done')], ['p', '◑ ' + L('आंशिक', 'Partial')], ['n', '○ ' + L('शुरू नहीं', 'Not started')]];
    return '<div class="seg3" data-seg="' + key + '">' + o.map(function (x) { var dis = pRank(x[0]) < pRank(min); return '<button type="button" data-v="' + x[0] + '" class="' + (cur === x[0] ? 'on ' : '') + (dis ? 'dis' : '') + '"' + (dis ? ' disabled' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>';
  }
  function pctRow(key, cur, min, label) {
    return '<div class="small" style="margin:6px 0 2px">' + label + ' – ' + L('विषय सूची में नहीं, अनुमान से चुनें', 'no topics listed – pick an estimate') + '</div><div class="seg3 pct" data-pct="' + key + '">' + [25, 50, 75, 90].map(function (v) { var dis = v < (Number(min) || 0); return '<button type="button" data-v="' + v + '" class="' + (Number(cur) === v ? 'on ' : '') + (dis ? 'dis' : '') + '"' + (dis ? ' disabled' : '') + '>' + v + '%</button>'; }).join('') + '</div>';
  }
  function loBlock(l) {
    var s = stOf(l.id), x = f.lo[l.id] || {}, fl = floor[l.id] || {}, pl = kpPlan(l), h = '<div class="past-lo"><div class="small"><b>' + esc(l.p + '-' + l.u + '.' + l.n) + '</b> ' + esc(LANG === 'hi' && l.h ? l.h : l.s) + '<div class="tiny muted">' + L('थ्योरी ', 'Theory ') + r1(pl.th) + L(' घं. · प्रैक्टिकल ', ' h · practical ') + r1(pl.pr) + L(' घं.', ' h') + '</div></div>' + seg3('lo:' + l.id, s, minOf(l.id));
    if (s === 'p') {
      var chip = function (kind, i, t) { var on = (x[kind] || []).indexOf(i) >= 0, lock = (fl[kind] || []).indexOf(i) >= 0; return '<button type="button" class="tchip' + (on ? ' on' : '') + (lock ? ' lock' : '') + '" data-pt="' + l.id + '|' + kind + '|' + i + '"' + (lock ? ' disabled' : '') + '>' + esc(t) + '</button>'; };
      if (pl.th > 0.05) h += (l.tt || []).length ? '<div class="small" style="margin:8px 0 4px"><b>' + L('थ्योरी टॉपिक', 'Theory topics') + '</b> – ' + L('जो पढ़ाए, टैप करें', 'tap those taught') + '</div><div class="tchips">' + l.tt.map(function (t, i) { return chip('tt', i, t); }).join('') + '</div>' : pctRow(l.id + '|tp', x.tp, fl.tp, L('थ्योरी', 'Theory'));
      if (pl.pr > 0.05) h += (l.pa || []).length ? '<div class="small" style="margin:8px 0 4px"><b>' + L('प्रैक्टिकल गतिविधियाँ', 'Practical activities') + '</b> – ' + L('जो कराईं, टैप करें', 'tap those done') + '</div><div class="tchips">' + l.pa.map(function (t, i) { return chip('pa', i, t); }).join('') + '</div>' : pctRow(l.id + '|pp', x.pp, fl.pp, L('प्रैक्टिकल', 'Practical'));
      var hh = vctPastHours(l, x); h += '<div class="tiny muted" style="margin-top:4px">= ' + L('थ्योरी ', 'theory ') + r1(hh.th) + ' + ' + L('प्रैक्टिकल ', 'practical ') + r1(hh.pr) + L(' घं. (अब तक)', ' h (so far)') + '</div>';
    }
    return h + '</div>';
  }
  function draw() {
    var y = window.scrollY, ck = calc(), allDone = months.every(function (m) { return pastRec(sec, m) || m === ym; });
    var h = formHead(L('पिछला रिकॉर्ड', 'Past record')) +
      (secs.length > 1 ? '<div class="chips" style="margin-bottom:6px">' + secs.map(function (s) { return '<button type="button" class="chip' + (s.id === sec.id ? ' on' : '') + '" data-psec="' + s.id + '">' + esc(L('कक्षा ', 'Class ') + s.cls + ' · ' + s.jrName) + '</button>'; }).join('') + '</div>' : '<p class="small muted">' + esc(L('कक्षा ', 'Class ') + sec.cls + ' · ' + sec.jrName) + '</p>') +
      '<div class="mon-strip">' + months.map(function (m, i) { var r = pastRec(sec, m), en = i === 0 || pastRec(sec, months[i - 1]); return '<button type="button" class="mon' + (m === ym ? ' on' : '') + (r ? ' done' : '') + (en ? '' : ' dis') + '" data-pm="' + m + '"' + (en ? '' : ' disabled') + '>' + esc(LL(PAST_MON[Number(m.slice(5, 7)) - 1]).slice(0, LANG === 'hi' ? 6 : 3)) + (r ? ' ✓' : '') + '</button>'; }).join('') + '</div>' +
      '<div class="datenote">📅 ' + L('<b>' + monName(ym) + '</b> के आखिरी दिन तक की स्थिति भरें (कुल मिलाकर, सिर्फ़ इस महीने की नहीं)।', 'Fill the status <b>as on the last day of ' + monName(ym) + '</b> (overall, not only this month).') + '</div>' +
      '<div class="q"><span class="stepno">1</span>' + L('इस महीने कितने दिन VE की कक्षा ली?', 'On how many days were VE classes taken this month?') + ' ' + qh('pastdays') + '</div>' +
      '<div class="stp-row"><span class="lbl">' + L('दिन (= पीरियड), अधिकतम ', 'Days (= periods), max ') + maxD + '</span>' + stepper('pDays', f.days === '' ? 0 : f.days, 0, maxD, 1) + '</div>';
    if (Number(f.days) === 0 && f.days !== '') h += '<div class="q" style="margin-top:8px">' + L('कक्षा क्यों नहीं हुई?', 'Why were there no classes?') + '</div>' + chipRow('preason', NOT_HELD.map(function (r) { return [r[0], LL(r[1])]; }), f.reason) + '<input id="pOther" class="' + (f.reason === 'Other' ? '' : 'hidden') + '" placeholder="' + L('कारण लिखें', 'Write the reason') + '" value="' + esc(f.reasonOther) + '">';
    h += '<div class="q" style="margin-top:12px"><span class="stepno">2</span>' + L('इकाई-वार स्थिति', 'Status by unit') + ' ' + qh('pastunits') + '</div><p class="tiny muted" style="margin:0 0 6px">' + L('पूरा = इकाई के सभी LO पूरे (पूरे घंटे)। आंशिक = LO-वार भरें।', 'Done = every LO of the unit complete (full hours). Partial = fill LO by LO.') + '</p>';
    units.forEach(function (u) {
      var us = pUnitState(u, f.lo), umin = u.los.every(function (l) { return minOf(l.id) === 'd'; }) ? 'd' : u.los.some(function (l) { return minOf(l.id) !== 'n'; }) ? 'p' : 'n';
      var show = us === 'p' || f.open[u.k];
      h += '<div class="past-unit"><div class="row between"><b class="small">' + esc(u.p + '-' + u.u + ' ' + u.name) + '</b><span class="tiny muted">' + u.los.length + ' LO</span></div>' + seg3('u:' + u.k, show && us !== 'd' ? 'p' : us, umin) +
        (show && us !== 'd' ? '<div class="past-los">' + u.los.map(loBlock).join('') + '</div>' : '') + '</div>';
    });
    h += '<div class="past-sum' + (ck.warn ? ' warn' : '') + '">' + L('इस महीने जुड़े LO घंटे: ', 'LO hours added this month: ') + '<b>' + ck.loH + '</b> · ' + L('दिनों से संभव: ', 'possible from days: ') + '<b>' + ck.cap + '</b>' +
      (ck.warn ? '<div>⚠ ' + L('LO घंटे दिनों से बहुत ज़्यादा हैं – स्थिति या दिन दोबारा देखें। फिर भी Submit कर सकते हैं (यह डेटा गुणवत्ता में दर्ज होगा)।', 'LO hours are far above what the days allow – please check the status or days. You can still submit (it is logged under data quality).') + '</div>' : '') + '</div>' +
      '<div class="submit-bar two"><button class="btn ghost" id="pCancel">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="pSave">Submit' + (idx < months.length - 1 ? ' → ' + esc(LL(PAST_MON[Number(months[idx + 1].slice(5, 7)) - 1])) : '') + '</button></div>';
    var main = render(h); window.scrollTo(0, y);
    bindFormHead(function () { return f.dirty; }, '#home');
    $('#pCancel').onclick = function () { leaveForm(function () { return f.dirty; }, '#home'); };
    $$('[data-psec]').forEach(function (b) { b.onclick = function () { var go = function () { S._pastSec = b.dataset.psec; S._pastMon = null; viewPast(); }; if (f.dirty) confirmBox(L('कक्षा बदलें?', 'Change class?'), '<p>' + L('इस महीने का भरा हुआ हट जाएगा।', 'What you filled for this month will be lost.') + '</p>', L('हाँ', 'Yes'), 'red').then(function (ok) { if (ok) go(); }); else go(); }; });
    $$('[data-pm]').forEach(function (b) { b.onclick = function () { var go = function () { S._pastMon = b.dataset.pm; viewPast(); }; if (f.dirty) confirmBox(L('महीना बदलें?', 'Change month?'), '<p>' + L('इस महीने का भरा हुआ हट जाएगा।', 'What you filled for this month will be lost.') + '</p>', L('हाँ', 'Yes'), 'red').then(function (ok) { if (ok) go(); }); else go(); }; });
    bindSteppers(main, function (id, v) { if (id === 'pDays') { f.days = v; f.dirty = true; draw(); } });
    if ($('[data-chips="preason"]')) bindChipRow(main, 'preason', function (v) { f.reason = v; f.dirty = true; $('#pOther').classList.toggle('hidden', v !== 'Other'); });
    var po = $('#pOther'); if (po) po.oninput = function () { f.reasonOther = po.value; f.dirty = true; };
    $$('[data-seg] button').forEach(function (b) { b.onclick = function () {
      if (b.disabled) return; var key = b.parentNode.dataset.seg, v = b.dataset.v; f.dirty = true;
      if (key.indexOf('u:') === 0) { var u = units.filter(function (x) { return 'u:' + x.k === key; })[0];
        if (v === 'p') { f.open[u.k] = true; u.los.forEach(function (l) { if (!f.lo[l.id]) setLo(l, minOf(l.id)); }); }
        else { delete f.open[u.k]; u.los.forEach(function (l) { setLo(l, pRank(v) >= pRank(minOf(l.id)) ? v : minOf(l.id)); }); }
      } else { var l = los.filter(function (x) { return 'lo:' + x.id === key; })[0]; setLo(l, v); }
      draw(); }; });
    $$('[data-pct] button').forEach(function (b) { b.onclick = function () { if (b.disabled) return; var p = b.parentNode.dataset.pct.split('|'); f.lo[p[0]][p[1]] = Number(b.dataset.v); f.dirty = true; draw(); }; });
    $$('[data-pt]').forEach(function (b) { b.onclick = function () { if (b.disabled) return; var p = b.dataset.pt.split('|'), arr = f.lo[p[0]][p[1]] = f.lo[p[0]][p[1]] || [], i = arr.indexOf(Number(p[2])); if (i >= 0) arr.splice(i, 1); else arr.push(Number(p[2])); f.dirty = true; draw(); }; });
    $('#pSave').onclick = function () {
      if (f.days === '') { f.days = 0; }
      if (Number(f.days) === 0 && !f.reason) return toast(L('दिन 0 हैं – कारण चुनें', 'Days are 0 – pick a reason'), 4000);
      if (f.reason === 'Other' && Number(f.days) === 0 && String(f.reasonOther).trim().length < 3) return toast(L('कारण लिखें', 'Write the reason'), 4000);
      var c = calc(), lo = {};
      Object.keys(f.lo).forEach(function (id) { if (f.lo[id].s && (f.lo[id].s !== 'n' || floor[id])) lo[id] = f.lo[id]; });
      var rec = { id: 'PST-' + sec.id + '-' + ym, type: 'past', vt: S.user.uid, secId: sec.id, jr: sec.jr, jrName: sec.jrName, sector: sec.sector, cls: sec.cls, month: ym, days: Number(f.days) || 0,
        reason: Number(f.days) ? '' : f.reason, reasonOther: Number(f.days) ? '' : f.reasonOther, mpp: sec.mpp || 45, lo: lo, cap: c.cap, loH: c.loH, ratio: c.ratio, warn: c.warn,
        created: new Date().toISOString(), status: 'submitted', sync: 'pending', appVer: VCT_CONFIG.APP_VERSION };
      var send = function () {
        saveForm(rec).then(function () { return enqueue({ kind: 'record', ref: { store: 'forms', id: rec.id } }); }).then(function () {
          toast(L('जमा ✓ ', 'Submitted ✓ ') + monName(ym), 2500); syncNow();
          f.dirty = false; S._pastMon = idx < months.length - 1 ? months[idx + 1] : null;
          if (idx < months.length - 1) viewPast(); else { toast(L('इस कक्षा का पिछला रिकॉर्ड पूरा ✓', 'Past record of this class complete ✓'), 3500); route('#home'); }
        });
      };
      if (c.warn) confirmBox('⚠ ' + L('घंटे ज़्यादा लग रहे हैं', 'Hours look too high'), '<p>' + L('इस महीने LO घंटे ' + c.loH + ', पर ' + f.days + ' दिनों से लगभग ' + c.cap + ' घंटे ही संभव हैं। फिर भी Submit करें?', 'LO hours this month are ' + c.loH + ', but ' + f.days + ' days allow about ' + c.cap + ' h. Submit anyway?') + '</p>', L('हाँ, Submit', 'Yes, submit'), '').then(function (ok) { if (ok) send(); });
      else send();
    };
  }
  draw();
}
