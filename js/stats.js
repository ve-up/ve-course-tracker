/* ===== VCT SECTION STATS v2.0 – same file runs in the VT app and on the server (Calc.gs) so figures match =====
 * Needs the KP LO engine (kpLoEngine, kpSectionCore, kpUnits, kpSessionTotals). No DOM, no Apps Script calls. */
function vctPad_(n) { return (n < 10 ? '0' : '') + n; }
function vctIso_(d) { return d.getFullYear() + '-' + vctPad_(d.getMonth() + 1) + '-' + vctPad_(d.getDate()); }
function vctAdd_(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return vctIso_(d); }
function vctDays_(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5); }
function vctWeek_(iso) { var d = new Date(iso + 'T00:00:00'), k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return vctIso_(d); }
function vctR1_(x) { return Math.round((Number(x) || 0) * 10) / 10; }
function vctPct_(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }

/* term of a class: the class's own dates (VT, with reason) or the state default from the Admin app (MM-DD) */
function vctTerm(sec, R, today) {
  if (sec.termStart && sec.termEnd) return { start: String(sec.termStart).slice(0, 10), end: String(sec.termEnd).slice(0, 10), own: true };
  var y = new Date(today + 'T00:00:00').getMonth() < 3 ? Number(today.slice(0, 4)) - 1 : Number(today.slice(0, 4));
  var board = Number(sec.cls) === 10 || Number(sec.cls) === 12;   // v2.3: Admin sets one end date for Class 9/11 and one for 10/12
  var s = String(R.term_start_default || '04-01'), e = String((board ? R.term_end_board : R.term_end_default) || R.term_end_default || '03-31');
  var start = y + '-' + s, end = (e < s ? y + 1 : y) + '-' + e;
  return { start: start, end: end, own: false };
}

/* working days (Mon–Sat) between two dates, both included */
function vctWorkDays(a, b) { var n = 0; for (var d = a; d <= b; d = vctAdd_(d, 1)) if (new Date(d + 'T00:00:00').getDay() !== 0) n++; return n; }
/* v2.1: expected working days between two dates from the Admin calendar (working days per month, R.workdays['yyyy-mm']).
 * A part month counts pro-rata: e.g. 22 working days in December, 4 of 31 days gone → 22 × 4/31 ≈ 2.8.
 * A month Admin has not filled falls back to Mon–Sat. */
function vctExpectedDays(a, b, R) {
  if (!a || !b || b < a) return 0;
  var wd = (R && R.workdays) || {}, exp = 0, d = a;
  while (d <= b) {
    var ym = d.slice(0, 7), y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)), dim = new Date(y, m, 0).getDate();
    var mEnd = ym + '-' + vctPad_(dim), to = b < mEnd ? b : mEnd, cover = vctDays_(d, to) + 1;
    if (wd[ym] !== undefined && wd[ym] !== '' && !isNaN(Number(wd[ym]))) exp += Number(wd[ym]) * cover / dim; else exp += vctWorkDays(d, to);
    d = vctAdd_(mEnd, 1);
  }
  return exp;
}

/* v2.3 past record (Apr–Dec 2026, filled once in the 1–10 Jan window).
 * One record per class per month = status "as on the last day of the month":
 *   { month:'2026-05', days, reason, lo: { loId: { s:'d'|'p'|'n', tt:[topic idx], pa:[activity idx], tp:%, pp:%, th:h, pr:h } } }
 * th / pr = cumulative hours worked out on the phone from the curriculum (done = planned; part = share of topics ticked, or % when the part has no topics).
 * Turned into one synthetic "past" session per month carrying only the month's increase, so the LO engine treats it like any session. */
function vctPastHours(lo, st) {   // cumulative theory / practical hours of one LO from its past-record state
  var pl = kpPlan(lo), nt = (lo.tt || []).length, np = (lo.pa || []).length;
  if (!st || st.s === 'n' || !st.s) return { th: 0, pr: 0 };
  if (st.s === 'd') return { th: pl.th, pr: pl.pr };
  var ft = nt ? Math.min(1, (st.tt || []).length / nt) : (Number(st.tp) || 0) / 100, fp = np ? Math.min(1, (st.pa || []).length / np) : (Number(st.pp) || 0) / 100;
  return { th: pl.th * ft, pr: pl.pr * fp };
}
/* v2.5: the latest submitted month is the current position – a lower status in any month lowers the hours.
 * Returns the valid months in order with cumulative hours per LO (h), the month's added LO hours (loH = sum of increases)
 * and how many LOs went down compared with the month before (down). Held ("stale") months are left out. */
function vctPastMonths(sec, los, past) {
  var byId = {}, prev = {}, out = []; los.forEach(function (l) { byId[l.id] = l; });
  (past || []).filter(function (p) { return p && p.month && p.status !== 'void' && p.status !== 'stale'; }).sort(function (a, b) { return a.month < b.month ? -1 : 1; }).forEach(function (p) {
    var y = Number(p.month.slice(0, 4)), m = Number(p.month.slice(5, 7)), lo = p.lo || {}, h = {}, add = 0, down = 0;
    Object.keys(lo).forEach(function (id) { if (!byId[id]) return; var x = vctPastHours(byId[id], lo[id]); if (x.th + x.pr > 0) h[id] = x; });
    Object.keys(byId).forEach(function (id) { var a = prev[id] || { th: 0, pr: 0 }, b = h[id] || { th: 0, pr: 0 }, d = (b.th + b.pr) - (a.th + a.pr); if (d > 1e-9) add += d; else if (d < -1e-9) down++; });
    out.push({ month: p.month, date: p.month + '-' + vctPad_(new Date(y, m, 0).getDate()), days: Number(p.days) || 0, periods: Number(p.periods) || Number(p.days) || 0, lo: lo, h: h, loH: add, down: down });
    prev = h;
  });
  return out;
}
/* the past record as ONE synthetic session (dated the last valid month) carrying the latest cumulative hours and ticks */
function vctPastSessions(sec, los, past) {
  var ms = vctPastMonths(sec, los, past); if (!ms.length) return [];
  var last = ms[ms.length - 1], byId = {}, f = { id: 'past', past: true, held: true, date: last.date, mpp: 60, los: [], split: {}, ticks: [], loStatus: {}, months: ms, days: 0, loH: 0 };
  los.forEach(function (l) { byId[l.id] = l; });
  f.periods = 0; ms.forEach(function (m) { f.days += m.days; f.periods += m.periods; });
  Object.keys(last.lo).forEach(function (id) {
    var L = byId[id], st = last.lo[id], h = last.h[id], i; if (!L || !st) return;
    var nt = (L.tt || []).length, np = (L.pa || []).length;
    if (st.s === 'd') { for (i = 0; i < nt; i++) f.ticks.push(id + '|t|' + i); for (i = 0; i < np; i++) f.ticks.push(id + '|p|' + i); }
    else if (st.s === 'p') { (st.tt || []).forEach(function (k) { f.ticks.push(id + '|t|' + k); }); (st.pa || []).forEach(function (k) { f.ticks.push(id + '|p|' + k); }); f.loStatus[id] = 'Continuing'; }
    if (h) { f.los.push(id); f.split[id] = { th: h.th, pr: h.pr }; f.loH += h.th + h.pr; }
  });
  return [f];
}
/* month check of the past record: LO hours of the month vs hours the entered days allow (days × minutes per period) */
function vctPastCheck(loH, days, mpp, R) {
  var cap = (Number(days) || 0) * (Number(mpp) || 45) / 60, ratio = cap > 0 ? loH / cap : (loH > 0.05 ? 99 : 0);
  return { cap: vctR1_(cap), loH: vctR1_(loH), ratio: Math.round(ratio * 10) / 10, warn: loH > 0.05 && ratio > (Number(R.past_warn_ratio) || 1.5) };
}

/*  sec      – class {id, jr, cls, sec, ppw, mpp, enB, enG, termStart, termEnd}
 *  los      – active LOs of that job role + class
 *  sessions – this class's submitted (not void) session records
 *  R        – rules; today – 'yyyy-mm-dd' */
function vctSectionStats(sec, los, sessions, R, today, past) {
  var pastS = vctPastSessions(sec, los, past);
  var list = pastS.concat(sessions.filter(function (f) { return f.status !== 'void'; })).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  var eng = kpLoEngine(los, list, R, null), core = kpSectionCore(eng), units = kpUnits(eng);
  var o = { secId: sec.id, P: vctR1_(core.P), C: vctR1_(core.C), cov: vctPct_(core.C, core.P), useful: vctR1_(core.useful), thP: vctR1_(core.thP), prP: vctR1_(core.prP), thU: vctR1_(core.thU), prU: vctR1_(core.prU),
    thA: vctR1_(core.thA), prA: vctR1_(core.prA), remH: vctR1_(core.rev), cnt: core.cnt, loTotal: eng.order.length };
  // pace (same rule as Kaushal Pragati): useful hours ÷ (planned hours × share of term gone)
  // v2.3 past record share: coverage from April–December alone, days and hours delivered
  var pc = pastS.length ? kpSectionCore(kpLoEngine(los, pastS, R, null)) : null, pDays = 0, pLoH = 0;
  var pMs = pastS.length ? pastS[0].months : [];
  var pPer = 0; pastS.forEach(function (f) { pDays += f.days; pPer += f.periods || 0; pLoH += f.loH; });
  o.past = { months: pMs.length, last: pMs.length ? pMs[pMs.length - 1].month : '', days: pDays, periods: pPer, delivered: vctR1_(pPer * (Number(sec.mpp) || 45) / 60), loH: vctR1_(pLoH),
    C: pc ? vctR1_(pc.C) : 0, cov: pc ? vctPct_(pc.C, core.P) : 0, thU: pc ? vctR1_(pc.thU) : 0, prU: pc ? vctR1_(pc.prU) : 0 };
  // hours-based coverage at the end of each month (useful hours capped per LO ÷ planned), April → today
  var cum = {}, cap = {}, mon = [], curM = '', usefulNow = 0;
  eng.order.forEach(function (id) { cap[id] = eng.map[id].plan.ph; cum[id] = 0; });
  pMs.forEach(function (pm) {   // past record: coverage straight from each month's cumulative hours (can go down)
    usefulNow = 0; eng.order.forEach(function (id) { var x = pm.h[id]; cum[id] = x ? x.th + x.pr : 0; usefulNow += Math.min(cum[id], cap[id]); });
    mon.push({ m: pm.month, cov: vctPct_(usefulNow, core.P) }); curM = pm.month;
  });
  if (pMs.length) curM = '';
  list.forEach(function (f) {
    if (!f.held || f.past) return; var mm = f.date.slice(0, 7);
    if (curM && mm !== curM) mon.push({ m: curM, cov: vctPct_(usefulNow, core.P) }); curM = mm;
    var sp = kpSessionSplit(f); Object.keys(sp).forEach(function (id) { if (cum[id] === undefined) return; var add = sp[id].th + sp[id].pr, before = Math.min(cum[id], cap[id]); cum[id] += add; usefulNow += Math.min(cum[id], cap[id]) - before; });
  });
  if (curM) mon.push({ m: curM, cov: vctPct_(usefulNow, core.P) });
  o.monthly = mon;
  var t = vctTerm(sec, R, today), total = Math.max(1, vctDays_(t.start, t.end)), gone = vctDays_(t.start, today), el = Math.max(0, Math.min(1, gone / total));
  o.term = t; o.el = Math.round(el * 1000) / 10; o.expected = vctR1_(core.P * el);
  o.pace = o.expected > 0 ? Math.round(core.useful / (core.P * el) * 100) : null;
  o.status = o.pace === null ? 'na' : o.pace >= R.pace_green ? 'ok' : o.pace >= R.pace_amber ? 'slow' : 'behind';

  // theory / practical balance: share of practical in useful hours vs in the curriculum
  var uh = core.thU + core.prU;
  o.prShare = uh > 0 ? vctPct_(core.prU, uh) : null; o.prSharePlan = vctPct_(core.prP, core.P);
  o.prLag = o.prShare !== null && uh >= 3 && o.prShare < Math.min(R.practical_share_warn || 35, o.prSharePlan);
  // sessions, attendance, remedial, reasons, weekly hours
  var held = 0, notHeld = 0, reasons = {}, pres = 0, poss = 0, att = [], low = 0, remS = 0, remN = 0, remLast = 0, wk = {}, thisWeek = vctWeek_(today), lastDate = '';
  list.forEach(function (f) {
    if (f.past) return;   // past record: no sessions / attendance / weekly figures (those count from the app's start)
    lastDate = f.date > lastDate ? f.date : lastDate;
    if (!f.held) { notHeld++; var k = f.reason || 'Other'; reasons[k] = (reasons[k] || 0) + 1; return; }
    held++; var p = Number(f.present) || 0, e = Number(f.enrolled) || 0; pres += p; poss += e;
    var a = e ? Math.round(p / e * 100) : 0; att.push({ d: f.date, a: a }); if (e && a < (R.attendance_warn_pct || 50)) low++;
    var tt = kpSessionTotals(f), w = vctWeek_(f.date);
    wk[w] = wk[w] || { h: 0, th: 0, pr: 0, rem: 0, n: 0 }; wk[w].h += tt.th + tt.pr + tt.rev; wk[w].th += tt.th; wk[w].pr += tt.pr; wk[w].rem += tt.rev; wk[w].n++;
    if (tt.rev > 0 || Number(f.remN) > 0) { remS++; remN += Number(f.remN) || 0; remLast = Number(f.remN) || remLast; }
  });
  // projected finish only once there is enough data (5+ sessions held and 3% of the course taught)
  o.eta = held + o.past.days >= 5 && core.useful >= 0.03 * core.P && gone > 0 ? vctAdd_(t.start, Math.round(gone * core.P / core.useful)) : '';
  o.etaLate = !!(o.eta && o.eta > t.end);
  // v2.3 can it finish by the term end? hours still needed vs hours the timetable allows in the remaining working days (Admin calendar)
  var need = Math.max(0, core.P - core.C), left = today < t.end ? vctExpectedDays(vctAdd_(today, 1), t.end, R) : 0;
  var can = left * (Number(sec.ppw) || 0) / 6 * (Number(sec.mpp) || 45) / 60;
  o.finish = { need: vctR1_(need), can: vctR1_(can), days: Math.round(left), short: vctR1_(Math.max(0, need - can)), ok: need <= can + 0.05, end: t.end };
  o.held = held; o.notHeld = notHeld; o.reasons = reasons; o.present = pres; o.possible = poss; o.att = poss ? vctPct_(pres, poss) : null;
  o.last10 = att.slice(-10); o.lowDays = low; o.remSessions = remS; o.remStudents = remN; o.remLast = remLast; o.lastDate = lastDate;
  o.weekPlan = vctR1_((Number(sec.ppw) || 0) * (Number(sec.mpp) || 0) / 60);
  o.weekDone = vctR1_(wk[thisWeek] ? wk[thisWeek].h : 0);
  o.weeks = Object.keys(wk).sort().map(function (k) { return { w: k, h: vctR1_(wk[k].h), th: vctR1_(wk[k].th), pr: vctR1_(wk[k].pr), rem: vctR1_(wk[k].rem), n: wk[k].n }; });
  // LOs waiting for verification, and LOs whose hours are reached but not marked complete
  o.pending = eng.order.filter(function (id) { var x = eng.map[id]; return x.claimed && !x.verified; }).map(function (id) { var x = eng.map[id]; return { id: id, why: x.why, A: vctR1_(x.A), ph: x.plan.ph }; });
  o.full = eng.order.filter(function (id) { return eng.map[id].full; });
  o.eng = eng; o.units = units;
  return o;
}

/* check-in compliance of a VT: days with a check-in ÷ expected working days (Admin calendar, pro-rata) from `from` to today */
function vctCheckinStats(checkins, from, today, R) {
  var days = {}; checkins.forEach(function (c) { if (c.date >= from && c.date <= today) days[c.date] = 1; });
  var n = Object.keys(days).length, exp = vctExpectedDays(from, today, R), wd = Math.max(n ? 1 : 0, Math.round(exp)), streak = 0;
  for (var d = today; d >= from; d = vctAdd_(d, -1)) { if (new Date(d + 'T00:00:00').getDay() === 0) continue; if (days[d]) streak++; else if (d !== today) break; }
  return { days: n, work: wd, pct: wd ? Math.min(100, vctPct_(n, wd)) : 0, streak: streak };
}
/* ===== END VCT SECTION STATS ===== */
