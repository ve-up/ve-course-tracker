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
function pastProgress(sec) { var ms = pastMonths(), done = 0, stale = 0; ms.forEach(function (m) { var r = pastRec(sec, m); if (r && r.status === 'stale') stale++; else if (r) done++; }); return { done: done, stale: stale, total: ms.length }; }
function pastSecs() { return mySections().filter(function (s) { return S.cur[s.jr] && losOf(s).length; }); }

/* Home card (only while the window is open) */
function pastHomeCard() {
  if (!pastOpen()) return '';
  var secs = pastSecs(); if (!secs.length) return '';
  return '<div class="past-card"><div class="row between"><b>📜 ' + L('पिछला रिकॉर्ड (अप्रैल–दिसंबर)', 'Past record (April–December)') + '</b>' + qh('past') + '</div>' +
    '<p class="small" style="margin:4px 0 8px">' + L('हर कक्षा का महीने-वार रिकॉर्ड ' + fmtDate(RULES.past_close) + ' तक भरें। उसके बाद यह पेज बंद हो जाएगा।', 'Fill each class month by month by ' + fmtDate(RULES.past_close) + '. The page closes after that.') + '</p>' +
    secs.map(function (s) { var p = pastProgress(s), full = p.done === p.total; return '<button class="btn ' + (full ? 'ghost' : '') + ' block" data-past="' + s.id + '" style="margin-top:6px">' + esc(L('कक्षा ', 'Class ') + s.cls + ' · ' + s.jrName) + ' – ' + p.done + '/' + p.total + L(' महीने', ' months') + (full ? ' ✓' : '') + (p.stale ? ' · ⚠ ' + p.stale + L(' दोबारा भरें', ' to update') : '') + '</button>'; }).join('') + '</div>';
}
function bindPastHome() { $$('[data-past]').forEach(function (b) { b.onclick = function () { S._pastSec = b.dataset.past; S._pastMon = null; route('#past'); }; }); }

/* status helpers */
function pUnits(los) { var U = {}, keys = []; los.forEach(function (l) { var k = l.p + '-' + l.u; if (!U[k]) { U[k] = { k: k, p: l.p, u: l.u, name: l.un || '', los: [] }; keys.push(k); } U[k].los.push(l); }); return keys.map(function (k) { return U[k]; }); }
function pUnitState(u, lo) { var n = 0, d = 0; u.los.forEach(function (l) { var s = (lo[l.id] || {}).s || 'n'; if (s === 'd') d++; else if (s === 'n') n++; }); return d === u.los.length ? 'd' : n === u.los.length ? 'n' : 'p'; }
function pRank(s) { return s === 'd' ? 2 : s === 'p' ? 1 : 0; }

function pDown(o, n) {   // did the status of any LO / topic go down from o to n (same month re-submitted)?
  var down = false;
  Object.keys(o || {}).forEach(function (id) {
    var a = o[id] || {}, b = (n || {})[id] || { s: 'n' };
    if (pRank(b.s) < pRank(a.s)) { down = true; return; }
    if (a.s === 'p' && b.s === 'p') {
      if ((a.tt || []).some(function (k) { return (b.tt || []).indexOf(k) < 0; }) || (a.pa || []).some(function (k) { return (b.pa || []).indexOf(k) < 0; })) down = true;
      if ((Number(b.tp) || 0) < (Number(a.tp) || 0) || (Number(b.pp) || 0) < (Number(a.pp) || 0)) down = true;
    }
  });
  return down;
}
function viewPast() {
  if (!pastOpen()) { render(formHead(L('पिछला रिकॉर्ड', 'Past record')) + '<div class="alert">' + L('यह पेज ' + fmtDate(RULES.past_open || '') + ' से ' + fmtDate(RULES.past_close || '') + ' तक ही खुला था।', 'This page was open only from ' + fmtDate(RULES.past_open || '') + ' to ' + fmtDate(RULES.past_close || '') + '.') + '</div>'); return; }
  var secs = pastSecs(); if (!secs.length) return route('#home');
  var sec = secs.filter(function (s) { return s.id === S._pastSec; })[0] || secs[0], months = pastMonths(), los = losOf(sec), units = pUnits(los);
  var ok = function (m) { var r = pastRec(sec, m); return r && r.status !== 'stale'; };
  var enabled = function (i) { return i === 0 || ok(months[i - 1]); };
  var firstTodo = months.filter(function (m) { return !ok(m); })[0];
  var ym = S._pastMon && months.indexOf(S._pastMon) >= 0 && enabled(months.indexOf(S._pastMon)) ? S._pastMon : (firstTodo || months[months.length - 1]);
  var idx = months.indexOf(ym), prevM = idx > 0 ? months[idx - 1] : null, prev = prevM ? pastRec(sec, prevM) : null, mine = pastRec(sec, ym);
  var base = JSON.parse(JSON.stringify((mine || prev || {}).lo || {})), floor = prev ? prev.lo || {} : {};
  var f = { days: mine ? mine.days : '', periods: mine ? (mine.periods || mine.days) : '', reason: mine ? mine.reason : '', reasonOther: mine ? mine.reasonOther || '' : '', lo: base, open: {}, dirty: false, showDone: false };
  var hidLo = function (l) { return (floor[l.id] || {}).s === 'd'; };   // completed in an earlier month → hidden here
  var visLos = function (u) { return u.los.filter(function (l) { return !hidLo(l); }); };
  var vState = function (u) { var v = visLos(u), d = 0, n = 0; v.forEach(function (l) { var x = (f.lo[l.id] || {}).s || 'n'; if (x === 'd') d++; else if (x === 'n') n++; }); return d === v.length ? 'd' : n === v.length ? 'n' : 'p'; };
  units.forEach(function (u) { if (visLos(u).length && vState(u) === 'p') f.open[u.k] = true; });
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
    var recs = pastOf(sec).filter(function (r) { return r.month < ym && r.status !== 'stale'; }).concat([{ month: ym, lo: f.lo }]);
    var ms = vctPastMonths(sec, los, recs), me = ms[ms.length - 1], ck = vctPastCheck(me ? me.loH : 0, Number(f.periods) || 0, sec.mpp, RULES);
    ck.down = me && ms.length > 1 ? me.down : 0;   // LOs with fewer hours than last month (lower status / fewer topics / lower %)
    return ck;
  }
  /* 3 choices – all always selectable (v2.4.1: no order or lock between them) */
  function seg3(key, cur) {
    var o = [['d', '✓ ' + L('पूरा', 'Done')], ['p', '◑ ' + L('आंशिक', 'Partial')], ['n', '○ ' + L('शुरू नहीं', 'Not started')]];
    return '<div class="seg3" data-seg="' + key + '">' + o.map(function (x) { return '<button type="button" data-v="' + x[0] + '" class="' + (cur === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
  }
  function pctRow(key, cur, min, label) {
    return '<div class="small" style="margin:6px 0 2px">' + label + ' – ' + L('विषय सूची में नहीं, अनुमान से चुनें', 'no topics listed – pick an estimate') + '</div><div class="seg3 pct" data-pct="' + key + '">' + [25, 50, 75, 90].map(function (v) { return '<button type="button" data-v="' + v + '" class="' + (Number(cur) === v ? 'on' : '') + '">' + v + '%</button>'; }).join('') + '</div>';
  }
  function loBlock(l) {
    var s = stOf(l.id), x = f.lo[l.id] || {}, fl = floor[l.id] || {}, pl = kpPlan(l), h = '<div class="past-lo"><div class="small"><b>' + esc(l.p + '-' + l.u + '.' + l.n) + '</b> ' + esc(LANG === 'hi' && l.h ? l.h : l.s) + '<div class="tiny muted">' + L('थ्योरी ', 'Theory ') + r1(pl.th) + L(' घं. · प्रैक्टिकल ', ' h · practical ') + r1(pl.pr) + L(' घं.', ' h') + '</div></div>' + seg3('lo:' + l.id, s, minOf(l.id));
    if (s === 'p') {
      // topics ticked in an earlier month are done – not shown again
      var doneT = (fl.tt || []).length, doneP = (fl.pa || []).length;
      var chip = function (kind, i, t) { var on = (x[kind] || []).indexOf(i) >= 0; return '<button type="button" class="tchip' + (on ? ' on' : '') + '" data-pt="' + l.id + '|' + kind + '|' + i + '">' + esc(t) + '</button>'; };
      var list = function (kind, items) { return items.map(function (t, i) { return (fl[kind] || []).indexOf(i) >= 0 ? '' : chip(kind, i, t); }).join(''); };
      if (pl.th > 0.05) h += (l.tt || []).length ? '<div class="small" style="margin:8px 0 4px"><b>' + L('थ्योरी टॉपिक', 'Theory topics') + '</b> – ' + L('जो पढ़ाए, टैप करें', 'tap those taught') + (doneT ? ' <span class="tiny muted">(' + doneT + L(' पहले हो चुके', ' done earlier') + ')</span>' : '') + '</div><div class="tchips">' + list('tt', l.tt) + '</div>' : pctRow(l.id + '|tp', x.tp, fl.tp, L('थ्योरी', 'Theory'));
      if (pl.pr > 0.05) h += (l.pa || []).length ? '<div class="small" style="margin:8px 0 4px"><b>' + L('प्रैक्टिकल गतिविधियाँ', 'Practical activities') + '</b> – ' + L('जो कराईं, टैप करें', 'tap those done') + (doneP ? ' <span class="tiny muted">(' + doneP + L(' पहले हो चुकीं', ' done earlier') + ')</span>' : '') + '</div><div class="tchips">' + list('pa', l.pa) + '</div>' : pctRow(l.id + '|pp', x.pp, fl.pp, L('प्रैक्टिकल', 'Practical'));
      var hh = vctPastHours(l, x); h += '<div class="tiny muted" style="margin-top:4px">= ' + L('थ्योरी ', 'theory ') + r1(hh.th) + ' + ' + L('प्रैक्टिकल ', 'practical ') + r1(hh.pr) + L(' घं. (अब तक)', ' h (so far)') + '</div>';
    }
    return h + '</div>';
  }
  function doneSummary() {   // read-only line: what is already complete from earlier months
    var hu = units.filter(function (u) { return !visLos(u).length; }), hl = los.filter(hidLo);
    if (!hl.length) return '';
    return '<div class="past-done"><button type="button" class="linkbtn" id="pDoneT">✓ ' + hu.length + L(' इकाइयाँ, ', ' units, ') + hl.length + L(' LO पिछले महीनों में पूरे', ' LOs completed in earlier months') + (f.showDone ? ' ▴' : ' ▾') + '</button>' +
      (f.showDone ? '<div class="tiny" style="margin-top:6px">' + units.map(function (u) { var d = u.los.filter(hidLo); if (!d.length) return ''; return '<div style="margin-bottom:4px"><b>' + esc(u.p + '-' + u.u + ' ' + u.name) + '</b>' + (d.length === u.los.length ? ' – ' + L('पूरी इकाई', 'whole unit') : '') + '<br>' + d.map(function (l) { return '✓ ' + esc(l.p + '-' + l.u + '.' + l.n + ' ' + (LANG === 'hi' && l.h ? l.h : l.s)); }).join('<br>') + '</div>'; }).join('') +
        '<div class="muted">' + L('बदलना हो तो उस महीने में जाएँ जिसमें "पूरा" चुना था।', 'To change one, open the month in which it was marked done.') + '</div></div>' : '') + '</div>';
  }
  function draw() {
    var y = window.scrollY, ck = calc();
    var h = formHead(L('पिछला रिकॉर्ड', 'Past record')) +
      (secs.length > 1 ? '<div class="chips" style="margin-bottom:6px">' + secs.map(function (s) { return '<button type="button" class="chip' + (s.id === sec.id ? ' on' : '') + '" data-psec="' + s.id + '">' + esc(L('कक्षा ', 'Class ') + s.cls + ' · ' + s.jrName) + '</button>'; }).join('') + '</div>' : '<p class="small muted">' + esc(L('कक्षा ', 'Class ') + sec.cls + ' · ' + sec.jrName) + '</p>') +
      '<div class="mon-strip">' + months.map(function (m, i) { var r = pastRec(sec, m), st = r && r.status === 'stale', en = enabled(i); return '<button type="button" class="mon' + (m === ym ? ' on' : '') + (r && !st ? ' done' : '') + (st ? ' stale' : '') + (en ? '' : ' dis') + '" data-pm="' + m + '"' + (en ? '' : ' disabled') + '>' + esc(LL(PAST_MON[Number(m.slice(5, 7)) - 1]).slice(0, LANG === 'hi' ? 6 : 3)) + (st ? ' ⚠' : r ? ' ✓' : '') + '</button>'; }).join('') + '</div>' +
      (mine && mine.status === 'stale' ? '<div class="alert err">⚠ ' + L('पिछले महीने में बदलाव हुआ है – यह महीना देखकर दोबारा Submit करें। तब तक यह और आगे के महीने डैशबोर्ड पर नहीं गिने जाएँगे।', 'An earlier month was changed – check this month and submit it again. Until then this and later months are not counted on the dashboard.') + '</div>' : '') +
      '<div class="datenote">📅 ' + L('<b>' + monName(ym) + '</b> के आखिरी दिन तक की स्थिति भरें।', 'Fill the status <b>as on the last day of ' + monName(ym) + '</b>.') + '</div>' +
      '<div class="q"><span class="stepno">1</span>' + L('उक्त माह में कितने दिन VE कक्षाएँ संचालित की गई थीं?', 'On how many days were VE classes held in that month?') + ' ' + qh('pastdays') + '</div>' +
      '<div class="stp-row"><span class="lbl">' + L('कक्षाएँ (दिन), अधिकतम ', 'Classes (days), max ') + maxD + '</span>' + stepper('pDays', f.days === '' ? 0 : f.days, 0, maxD, 1) + '</div>' +
      (Number(f.days) > 0 ? '<div class="q" style="margin-top:8px"><span class="stepno">2</span>' + L('उक्त माह में VE के कितने period पढ़ाए गए थे?', 'How many VE periods were taught in that month?') + ' ' + qh('pastper') + '</div>' +
        '<div class="stp-row"><span class="lbl">' + L('Period, ', 'Periods, ') + f.days + '–' + f.days * 4 + '</span>' + stepper('pPer', f.periods, f.days, f.days * 4, 1) + '</div>' : '');
    if (Number(f.days) === 0 && f.days !== '') h += '<div class="q" style="margin-top:8px">' + L('कक्षा क्यों नहीं हुई?', 'Why were there no classes?') + '</div>' + chipRow('preason', NOT_HELD.map(function (r) { return [r[0], LL(r[1])]; }), f.reason) + '<input id="pOther" class="' + (f.reason === 'Other' ? '' : 'hidden') + '" placeholder="' + L('कारण लिखें', 'Write the reason') + '" value="' + esc(f.reasonOther) + '">';
    h += '<div class="q" style="margin-top:12px"><span class="stepno">' + (Number(f.days) > 0 ? 3 : 2) + '</span>' + L('इकाई-वार स्थिति', 'Status by unit') + ' ' + qh('pastunits') + '</div><p class="tiny muted" style="margin:0 0 6px">' + L('पूरा = इकाई के सभी LO पूरे (पूरे घंटे)। आंशिक = LO-वार भरें। कोई भी विकल्प कभी भी चुन सकते हैं।', 'Done = every LO of the unit complete (full hours). Partial = fill LO by LO. Any choice can be picked at any time.') + '</p>' + doneSummary();
    units.forEach(function (u) {
      var v = visLos(u); if (!v.length) return;
      var us = vState(u), umin = v.every(function (l) { return minOf(l.id) !== 'n'; }) ? 'p' : 'n', show = us === 'p' || f.open[u.k];
      h += '<div class="past-unit"><div class="row between"><b class="small">' + esc(u.p + '-' + u.u + ' ' + u.name) + '</b><span class="tiny muted">' + v.length + (v.length < u.los.length ? '/' + u.los.length : '') + ' LO</span></div>' + seg3('u:' + u.k, show && us !== 'd' ? 'p' : us, umin) +
        (show && us !== 'd' ? '<div class="past-los">' + v.map(loBlock).join('') + '</div>' : '') + '</div>';
    });
    h += '<div class="past-sum' + (ck.warn || ck.down ? ' warn' : '') + '">' + L('इस माह जोड़े गए LO के कुल घंटे: <b>' + ck.loH + '</b> पर उक्त माह के period के आधार पर उपलब्ध घंटे मात्र <b>' + ck.cap + '</b> हैं।', 'LO hours added this month: <b>' + ck.loH + '</b>, but hours available from that month\'s periods are only <b>' + ck.cap + '</b>.') +
      (ck.down ? '<div>⚠ ' + L(ck.down + ' LO पिछले महीने से कम – घंटे घटेंगे।', ck.down + ' LO(s) lower than last month – hours will reduce.') + '</div>' : '') +
      (ck.warn ? '<div>⚠ ' + L('LO घंटे period से बहुत ज़्यादा हैं – स्थिति या period दोबारा देखें। फिर भी Submit कर सकते हैं।', 'LO hours are far above what the periods allow – please check the status or periods. You can still submit.') + '</div>' : '') + '</div>' +
      '<div class="submit-bar two"><button class="btn ghost" id="pCancel">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="pSave">Submit</button></div>';
    var main = render(h); window.scrollTo(0, y);
    bindFormHead(function () { return f.dirty; }, '#home');
    $('#pCancel').onclick = function () { leaveForm(function () { return f.dirty; }, '#home'); };
    var dt = $('#pDoneT'); if (dt) dt.onclick = function () { f.showDone = !f.showDone; draw(); };
    var swap = function (fn, title) { if (f.dirty) confirmBox(title, '<p>' + L('इस महीने का भरा हुआ हट जाएगा।', 'What you filled for this month will be lost.') + '</p>', L('हाँ', 'Yes'), 'red').then(function (ok2) { if (ok2) fn(); }); else fn(); };
    $$('[data-psec]').forEach(function (b) { b.onclick = function () { swap(function () { S._pastSec = b.dataset.psec; S._pastMon = null; viewPast(); }, L('कक्षा बदलें?', 'Change class?')); }; });
    $$('[data-pm]').forEach(function (b) { b.onclick = function () { swap(function () { S._pastMon = b.dataset.pm; viewPast(); }, L('महीना बदलें?', 'Change month?')); }; });
    bindSteppers(main, function (id, v) { if (id === 'pDays') { f.days = v; f.periods = Math.max(v, Math.min(v * 4, Number(f.periods) || v)); f.dirty = true; draw(); } if (id === 'pPer') { f.periods = v; f.dirty = true; draw(); } });
    if ($('[data-chips="preason"]')) bindChipRow(main, 'preason', function (v) { f.reason = v; f.dirty = true; $('#pOther').classList.toggle('hidden', v !== 'Other'); });
    var po = $('#pOther'); if (po) po.oninput = function () { f.reasonOther = po.value; f.dirty = true; };
    $$('[data-seg] button').forEach(function (b) { b.onclick = function () {
      if (b.disabled) return; var key = b.parentNode.dataset.seg, v = b.dataset.v; f.dirty = true;
      if (key.indexOf('u:') === 0) { var u = units.filter(function (x) { return 'u:' + x.k === key; })[0], vl = visLos(u);
        if (v === 'p') { f.open[u.k] = true; vl.forEach(function (l) { if (!f.lo[l.id]) setLo(l, minOf(l.id)); }); }
        else { delete f.open[u.k]; vl.forEach(function (l) { setLo(l, v); }); }
      } else { var l = los.filter(function (x) { return 'lo:' + x.id === key; })[0]; setLo(l, v); }
      draw(); }; });
    $$('[data-pct] button').forEach(function (b) { b.onclick = function () { if (b.disabled) return; var p = b.parentNode.dataset.pct.split('|'); f.lo[p[0]][p[1]] = Number(b.dataset.v); f.dirty = true; draw(); }; });
    $$('[data-pt]').forEach(function (b) { b.onclick = function () { var p = b.dataset.pt.split('|'), arr = f.lo[p[0]][p[1]] = f.lo[p[0]][p[1]] || [], i = arr.indexOf(Number(p[2])); if (i >= 0) arr.splice(i, 1); else arr.push(Number(p[2])); f.dirty = true; draw(); }; });
    $('#pSave').onclick = function () {
      if (f.days === '') { f.days = 0; }
      if (Number(f.days) === 0 && !f.reason) return toast(L('दिन 0 हैं – कारण चुनें', 'Days are 0 – pick a reason'), 4000);
      if (f.reason === 'Other' && Number(f.days) === 0 && String(f.reasonOther).trim().length < 3) return toast(L('कारण लिखें', 'Write the reason'), 4000);
      var c = calc(), lo = {};
      Object.keys(f.lo).forEach(function (id) { if (f.lo[id].s && (f.lo[id].s !== 'n' || floor[id] || (mine && (mine.lo || {})[id]))) lo[id] = f.lo[id]; });
      var rec = { id: 'PST-' + sec.id + '-' + ym, type: 'past', vt: S.user.uid, secId: sec.id, jr: sec.jr, jrName: sec.jrName, sector: sec.sector, cls: sec.cls, month: ym, days: Number(f.days) || 0, periods: Number(f.days) ? Math.max(Number(f.days), Number(f.periods) || Number(f.days)) : 0,
        reason: Number(f.days) ? '' : f.reason, reasonOther: Number(f.days) ? '' : f.reasonOther, mpp: sec.mpp || 45, lo: lo, cap: c.cap, loH: c.loH, ratio: c.ratio, warn: c.warn,
        created: new Date().toISOString(), status: 'submitted', sync: 'pending', appVer: VCT_CONFIG.APP_VERSION };
      // a lower status than this month's saved one changes the later months: they are held until the VT updates them
      var later = mine && mine.status !== 'stale' && pDown(mine.lo, lo) ? pastOf(sec).filter(function (r) { return r.month > ym && r.status !== 'stale'; }) : [];
      var send = function () {
        var ch = [saveForm(rec).then(function () { return enqueue({ kind: 'record', ref: { store: 'forms', id: rec.id } }); })];
        later.forEach(function (r) { r.status = 'stale'; r.sync = 'pending'; ch.push(saveForm(r).then(function () { return enqueue({ kind: 'record', ref: { store: 'forms', id: r.id } }); })); });
        Promise.all(ch).then(function () {
          f.dirty = false; syncNow();
          toast(L('जमा ✓ ', 'Submitted ✓ ') + monName(ym) + (later.length ? ' · ⚠ ' + later.length + L(' आगे के महीने दोबारा भरें', ' later months to update') : ''), 4000);
          route('#home');
        });
      };
      var warnHours = function (next) { if (c.warn) confirmBox('⚠ ' + L('घंटे ज़्यादा लग रहे हैं', 'Hours look too high'), '<p>' + L('इस माह जोड़े गए LO के कुल घंटे ' + c.loH + ' पर ' + f.periods + ' period के आधार पर उपलब्ध घंटे मात्र ' + c.cap + ' हैं। फिर भी Submit करें?', 'LO hours added this month are ' + c.loH + ', but ' + f.periods + ' periods allow only ' + c.cap + ' h. Submit anyway?') + '</p>', L('हाँ, Submit', 'Yes, submit'), '').then(function (ok2) { if (ok2) next(); }); else next(); };
      var warnLater = function (next) { if (later.length) confirmBox('⚠ ' + L('आगे के महीनों पर असर', 'Later months affected'), '<p>' + L('आपने ' + monName(ym) + ' में किसी इकाई / LO / टॉपिक की स्थिति कम की है। इसका असर आगे के महीनों (' + later.map(function (r) { return monName(r.month); }).join(', ') + ') पर पड़ता है।', 'You lowered the status of a unit / LO / topic in ' + monName(ym) + '. This affects the later months (' + later.map(function (r) { return monName(r.month); }).join(', ') + ').') + '</p><p><b>' + L('Submit के बाद ये महीने दोबारा देखकर Submit करने होंगे। तब तक ये डैशबोर्ड पर नहीं गिने जाएँगे।', 'After submitting you must check and submit these months again. Until then they are not counted on the dashboard.') + '</b></p>', L('समझ गया, Submit', 'Understood, submit'), 'red').then(function (ok2) { if (ok2) next(); }); else next(); };
      var warnDown = function (next) { if (c.down) confirmBox('⚠ ' + L('पिछले महीने से कम', 'Lower than last month'), '<p>' + L(c.down + ' LO की स्थिति पिछले महीने से कम है – उनके घंटे घटेंगे और कोर्स की प्रगति कम दिखेगी। फिर भी Submit करें?', c.down + ' LO(s) are lower than last month – their hours will reduce and course progress will go down. Submit anyway?') + '</p>', L('हाँ, Submit', 'Yes, submit'), '').then(function (ok2) { if (ok2) next(); }); else next(); };
      warnLater(function () { warnDown(function () { warnHours(send); }); });
    };
  }
  draw();
}
