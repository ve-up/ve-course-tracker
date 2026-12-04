/* ===== KP LO ENGINE v2 =====
 * One calculation for LO / unit / section progress, used word-for-word by the VT app (app/js/engine.js)
 * and by the server (copied into gas/Snapshot.gs between the ENGINE markers). Do not edit only one copy.
 * R = rules object (Admin app), plain ES5 so it runs in Apps Script and on old phones.
 */
/* planned theory / practical hours of an LO; fixes curriculum rows where th + prh does not add up to ph */
function kpPlan(lo) {
  var ph = Number(lo.ph) || 0, th = Number(lo.th) || 0, pr = Number(lo.prh) || 0, s = th + pr, fix = '';
  if (s <= 0.05) { fix = 'split'; if (lo.pr) { th = ph / 2; pr = ph / 2; } else { th = ph; pr = 0; } }
  else if (Math.abs(s - ph) > 0.05) { fix = 'scale'; th = ph * th / s; pr = ph * pr / s; }
  return { ph: ph, th: th, pr: pr, fix: fix, needPr: pr > 0.05 };
}
/* period cards (v1.6): each period = one LO + theory / practical / half-half / revision; returns periods per LO */
function kpCardSplit(cards) {
  var o = {};
  (cards || []).forEach(function (c) {
    if (!c || !c.lo) return; var x = o[c.lo] = o[c.lo] || { th: 0, pr: 0, rev: 0 };
    if (c.t === 'th') x.th += 1; else if (c.t === 'pr') x.pr += 1; else if (c.t === 'mix') { x.th += 0.5; x.pr += 0.5; } else if (c.t === 'rev') x.rev += 1;
  });
  return o;
}
/* per-LO hours of one held session: { loId: { th, pr, rev } } */
function kpSessionSplit(f) {
  var out = {}, los = f.los || [], h = Number(f.hours) || 0, mpp = Number(f.mpp) || 0;
  if (!f.held || !los.length) return out;
  var split = f.cards && f.cards.length ? kpCardSplit(f.cards) : f.split;
  if (split && mpp) {
    los.forEach(function (id) { var s = split[id] || {}; out[id] = { th: (Number(s.th) || 0) * mpp / 60, pr: (Number(s.pr) || 0) * mpp / 60, rev: (Number(s.rev) || 0) * mpp / 60 }; });
    return out;
  }
  if (f.stype === 'Revision') { los.forEach(function (id) { out[id] = { th: 0, pr: 0, rev: h / los.length }; }); return out; }
  var share = h / los.length, k = f.stype === 'Practical' ? 1 : f.stype === 'Mixed' ? 0.5 : 0;   // records made before v1.5
  los.forEach(function (id) { out[id] = { th: share * (1 - k), pr: share * k, rev: 0 }; });
  return out;
}
/* theory / practical / revision hours of a whole session (for weekly charts) */
function kpSessionTotals(f) {
  var o = { th: 0, pr: 0, rev: 0 }, sp = kpSessionSplit(f);
  Object.keys(sp).forEach(function (id) { o.th += sp[id].th; o.pr += sp[id].pr; o.rev += sp[id].rev; });
  if (f.held && (!f.los || !f.los.length)) o.th += Number(f.hours) || 0;
  return o;
}
/* LO table of one section.
 * los: active LOs of the class; sessions: non-void sessions sorted by date (+created);
 * rosterOn(date) -> students on roll that day (optional, for exposure) */
function kpLoEngine(los, sessions, R, rosterOn) {
  var m = {}, order = [], other = { rev: 0, inactive: 0 };
  los.forEach(function (lo) {
    m[lo.id] = { lo: lo, plan: kpPlan(lo), A: 0, thA: 0, prA: 0, rev: 0, n: 0, ticks: {}, prac: false, last: '', first: '', lastDate: '', present: {}, theoryStreak: 0 };
    order.push(lo.id);
  });
  sessions.forEach(function (f) {
    if (!f.held) return;
    var sp = kpSessionSplit(f), ab = {}, roster = null;
    (f.absent || []).forEach(function (x) { ab[x] = 1; });
    Object.keys(sp).forEach(function (id) {
      var x = m[id], s = sp[id];
      if (!x) { other.inactive += s.th + s.pr + s.rev; return; }
      if (s.rev) { x.rev += s.rev; other.rev += s.rev; }                 // revision: no progress, ticks or status
      if (s.th + s.pr <= 0) return;
      x.thA += s.th; x.prA += s.pr; x.A += s.th + s.pr; x.n++;
      if (!x.first) x.first = f.date; x.lastDate = f.date;
      (f.ticks || []).forEach(function (t) { if (t.indexOf(id + '|') === 0) x.ticks[t] = 1; });
      if (s.pr > 0 && f.photo) x.prac = true;
      x.theoryStreak = s.pr > 0 ? 0 : x.theoryStreak + 1;
      var st = f.loStatus && f.loStatus[id]; if (st) x.last = st;      // the latest status wins (an LO can be re-opened)
      if (rosterOn) { roster = roster || rosterOn(f.date); roster.forEach(function (stu) { if (!ab[stu.id]) x.present[stu.id] = 1; }); }
    });
  });
  var vh = R.verify_hours_pct / 100, vt = R.verify_tick_pct / 100, vp = (R.verify_practical_pct === undefined ? 50 : R.verify_practical_pct) / 100;
  order.forEach(function (id) {
    var x = m[id], lo = x.lo, pl = x.plan, P = pl.ph, nt = (lo.tt || []).length, np = (lo.pa || []).length, tT = 0, tP = 0;
    Object.keys(x.ticks).forEach(function (k) { var t = k.split('|')[1]; if (t === 't') tT++; else if (t === 'p') tP++; });
    x.tickT = nt ? Math.min(1, tT / nt) : 1; x.tickP = np ? Math.min(1, tP / np) : 1; x.noItems = !nt && !np;
    // VCT v2.1: R.auto_complete – no "LO complete" button; an LO is complete once every theory topic and practical activity
    // has been ticked at least once and its hours reach the verification hours rule. Otherwise the VT's own "Completed" status (KP).
    x.claimed = R.auto_complete ? (x.n > 0 && x.tickT >= 1 && x.tickP >= 1 && x.A >= vh * P - 1e-9) : x.last === 'Completed';
    var w = [];
    if (x.claimed) {
      if (x.A < vh * P) w.push('h');
      if (pl.needPr && x.prA < vp * pl.pr) w.push('x');
      if (pl.needPr && R.verify_photo_required && !x.prac) w.push('p');
      if (x.tickT < vt) w.push('t');
      if (x.tickP < vt) w.push('q');
    }
    x.why = w.join(''); x.verified = x.claimed && !w.length;
    x.st = x.verified ? 'v' : x.claimed ? 'c' : !x.n ? 'n' : x.last === 'Continuing' ? 'g' : 's';
    x.credit = x.verified ? P : Math.min(x.A, R.credit_cap_pct / 100 * P);
    x.pct = P ? Math.round(x.credit / P * 100) : 0;
    x.useful = Math.min(x.A, P); x.extra = Math.max(0, x.A - P);
    x.thU = Math.min(x.thA, pl.th); x.prU = Math.min(x.prA, pl.pr);
    x.thPct = pl.th > 0.05 ? Math.round(x.thU / pl.th * 100) : null; x.prPct = pl.pr > 0.05 ? Math.round(x.prU / pl.pr * 100) : null;
    x.ratio = P ? x.A / P : 0;
    x.rush = x.claimed && x.ratio < R.rush_pct / 100; x.drag = x.ratio > R.drag_pct / 100;
    x.full = !x.claimed && x.n > 0 && x.A >= P;                         // planned hours done but not complete (auto: topics still un-ticked)
    if (R.auto_complete) { x.leftT = Math.max(0, nt - Math.round(x.tickT * nt)); x.leftP = Math.max(0, np - Math.round(x.tickP * np)); x.hoursLeft = Math.max(0, vh * P - x.A); }
  });
  return { map: m, order: order, other: other };
}
/* section totals from the LO table */
function kpSectionCore(eng) {
  var o = { PA: 0, CA: 0, PB: 0, CB: 0, P: 0, C: 0, thP: 0, prP: 0, thA: 0, prA: 0, thU: 0, prU: 0, useful: 0, extra: 0, rev: eng.other.rev, inactive: eng.other.inactive, cnt: { v: 0, c: 0, g: 0, s: 0, n: 0 }, fix: 0 };
  eng.order.forEach(function (id) {
    var x = eng.map[id], pl = x.plan;
    if (x.lo.p === 'A') { o.PA += pl.ph; o.CA += x.credit; } else { o.PB += pl.ph; o.CB += x.credit; }
    o.thP += pl.th; o.prP += pl.pr; o.thA += x.thA; o.prA += x.prA; o.thU += x.thU; o.prU += x.prU; o.useful += x.useful; o.extra += x.extra;
    o.cnt[x.st]++; if (pl.fix) o.fix++;
  });
  o.P = o.PA + o.PB; o.C = o.CA + o.CB; o.total = o.thA + o.prA + o.rev + o.inactive;
  return o;
}
/* unit roll-up: progress % = credit / planned, theory/practical % capped per LO, 5-level status */
function kpUnits(eng) {
  var U = {}, keys = [];
  eng.order.forEach(function (id) {
    var x = eng.map[id], lo = x.lo, k = lo.p + '|' + lo.u;
    if (!U[k]) { U[k] = { part: lo.p, u: lo.u, name: lo.un || '', ids: [], ph: 0, credit: 0, th: 0, pr: 0, thU: 0, prU: 0, st: { v: 0, c: 0, g: 0, s: 0, n: 0 } }; keys.push(k); }
    var u = U[k]; u.ids.push(id); u.ph += x.plan.ph; u.credit += x.credit; u.th += x.plan.th; u.pr += x.plan.pr; u.thU += x.thU; u.prU += x.prU; u.st[x.st]++;
  });
  return keys.map(function (k) {
    var u = U[k], n = u.ids.length;
    u.pct = u.ph ? Math.round(u.credit / u.ph * 100) : 0;
    u.thPct = u.th > 0.05 ? Math.round(u.thU / u.th * 100) : null; u.prPct = u.pr > 0.05 ? Math.round(u.prU / u.pr * 100) : null;
    u.status = u.st.n === n ? 'n' : u.st.v === n ? 'v' : u.st.v + u.st.c === n ? 'c' : (u.st.g || u.st.c || u.st.v) ? 'g' : 's';
    return u;
  }).sort(function (a, b) { return a.part === b.part ? a.u - b.u : (a.part < b.part ? -1 : 1); });
}
/* ===== END KP LO ENGINE ===== */
