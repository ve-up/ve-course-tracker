/* VE Course Tracker v2.0 – progress tab, reports (WhatsApp text + PDF file), Settings, Complaint / Suggestions, comments from Admin / State */
'use strict';

/* ================= common ================= */
function mmdd(v) { var p = String(v || '').split('-'); return p.length === 2 ? p[1] + '-' + p[0] : v; }
function termDefaultText() { return mmdd(RULES.term_start_default) + ' → ' + mmdd(RULES.term_end_default); }
function secStats(sec) { if (!S.cur[sec.jr]) return null; return vctSectionStats(sec, losOf(sec), sessionsOf(sec), RULES, today(), pastOf(sec)); }
function stPill(st, pace) {
  var t = { ok: '🟢 ' + L('समय पर', 'On track'), slow: '🟡 ' + L('थोड़ा पीछे', 'Slightly behind'), behind: '🔴 ' + L('बहुत पीछे', 'Far behind'), na: '⚪ ' + L('सत्र शुरू नहीं', 'Term not started') }[st || 'na'];
  return '<span class="pill-st ps-' + (st || 'na') + '">' + t + (pace !== null && pace !== undefined ? ' · ' + pace + '%' : '') + '</span>';
}
function reasonLabel(code) { var r = NOT_HELD.filter(function (x) { return x[0] === code; })[0]; return r ? LL(r[1]) : code; }
function setupDate() { var d = S.profile && S.profile.created ? isoDate(new Date(S.profile.created)) : ''; var first = S.checkins.map(function (c) { return c.date; }).concat(S.forms.map(function (f) { return f.date; }).filter(Boolean)).sort()[0] || today(); return d && d < first ? d : first; }
function loById(sec, id) { var c = S.cur[sec.jr]; return c && c.los.filter(function (l) { return l.id === id; })[0]; }

/* ================= PROGRESS TAB ================= */
function viewProgress() {
  if (!isSetupDone()) return route('#setup');
  var t = today(), m0 = t.slice(0, 8) + '01', cm = vctCheckinStats(S.checkins, m0 < setupDate() ? setupDate() : m0, t, RULES), call = vctCheckinStats(S.checkins, setupDate(), t, RULES);
  var h = '<h1>' + L('पाठ्यक्रम प्रगति', 'Course progress') + '</h1>' +
    '<div class="card"><div class="row between"><b>📍 ' + L('Check-in अनुपालन', 'Check-in compliance') + '</b><span class="small muted">' + L('Admin कैलेंडर', 'Admin calendar') + ' ' + qh('compliance') + '</span></div>' +
    '<div class="pp-kpis"><div class="pp-kpi"><b>' + cm.days + ' / ' + cm.work + '</b><span>' + L('इस माह के कार्य-दिवस', 'Working days this month') + ' (' + cm.pct + '%)</span></div>' +
    '<div class="pp-kpi"><b>' + call.streak + '</b><span>' + L('लगातार दिन (स्ट्रीक)', 'Day streak') + '</span></div></div>' + bar(cm.pct) +
    '<div class="share-row"><button class="btn ghost sm" id="pMonth">🗓 ' + L('रिपोर्ट', 'Report') + '</button>' + qh('monthly') + '</div></div>';
  mySections().forEach(function (s) {
    var x = secStats(s); if (!x) { h += '<div class="card"><b>' + esc(secLabel(s)) + '</b><p class="small muted">' + L('पाठ्यक्रम लोड नहीं हुआ – इंटरनेट के साथ ऐप खोलें।', 'Curriculum not loaded – open the app with internet.') + '</p></div>'; return; }
    h += progressCard(s, x);
  });
  render(h + '<p class="tiny muted center">✓ ' + L('सत्यापित', 'verified') + ' · ◉ ' + L('पूर्ण-असत्यापित', 'claimed') + ' · ◑ ' + L('जारी', 'going') + ' · ◔ ' + L('शुरू', 'started') + ' · ○ ' + L('शुरू नहीं', 'not started') + '</p>');
  $('#pMonth').onclick = reportModal;
  $$('[data-pshare]').forEach(function (b) { b.onclick = function () { var p = b.dataset.pshare.split('|'); var s = findSec(p[1]); if (p[0] === 'wa') shareWA(classReportText(s)); else if (p[0] === 'pdf') classReportPdf(s); else classReportCsv(s); }; });
}
function progressCard(s, x) {
  var c = x.cnt, rs = Object.keys(x.reasons);
  var h = '<div class="card"><div class="row between"><b>' + esc(secLabel(s)) + '</b><b style="font-size:1.25rem">' + x.cov + '%</b></div>' + bar(x.cov) +
    '<div style="margin-top:6px">' + stPill(x.status, x.pace) + qh('pace') + ' ' + qh('coverage') + (x.term.own ? ' <span class="tiny muted">' + L('कक्षा की अपनी सत्र तिथियाँ', 'own term dates') + '</span>' : '') + '</div>' +
    '<div class="pp-kpis">' +
    '<div class="pp-kpi"><b>' + (x.eta ? fmtDate(x.eta) : '—') + '</b><span>' + L('इसी रफ़्तार से पूरा होगा', 'Projected finish') + ' ' + qh('eta') + (x.eta ? '' : ' · ' + L('5 सत्र के बाद अनुमान', 'shown after 5 sessions')) + (x.eta ? (x.etaLate ? ' · <b style="color:var(--red);display:inline;font-size:.72rem">' + L('सत्र-अंत ', 'term end ') + fmtDate(x.term.end) + L(' के बाद', ' – late') + '</b>' : ' · ' + L('सत्र-अंत से पहले ✓', 'before term end ✓')) : '') + '</span></div>' +
    (x.finish ? '<div class="pp-kpi"><b' + (x.finish.ok ? '' : ' style="color:var(--red)"') + '>' + (x.finish.ok ? '✅ ' + L('हाँ', 'Yes') : '🔴 ' + L('नहीं', 'No') + ' (−' + x.finish.short + L(' घं.', ' h') + ')') + '</b><span>' + L('सत्र-अंत ', 'Finish by ') + fmtDate(x.finish.end) + L(' तक पूरा होगा?', '?') + ' ' + qh('finish') + ' · ' + L('बाकी ', 'left ') + x.finish.need + L(' घं., संभव ', ' h, possible ') + x.finish.can + L(' घं.', ' h') + '</span></div>' : '') +
    (x.past && x.past.months ? '<div class="pp-kpi"><b>' + x.past.cov + '%</b><span>' + L('पिछला रिकॉर्ड (अप्रैल–दिसंबर) से', 'From past record (April–December)') + ' · ' + x.past.days + L(' दिन', ' days') + '</span></div>' : '') +
    '<div class="pp-kpi"><b>' + x.weekDone + ' / ' + x.weekPlan + L(' घं.', ' h') + '</b><span>' + L('इस सप्ताह पढ़ाया / तय', 'This week taught / planned') + ' ' + qh('week') + (x.weekDone < x.weekPlan * 0.6 && new Date().getDay() >= 5 ? ' ⚠' : '') + '</span></div>' +
    '<div class="pp-kpi"><b>' + x.thU + '/' + x.thP + ' · ' + x.prU + '/' + x.prP + '</b><span>' + L('थ्योरी · प्रैक्टिकल घं.', 'Theory · practical h') + ' ' + qh('thpr') + '</span></div>' +
    '<div class="pp-kpi"><b>' + (x.prShare === null ? '—' : x.prShare + '%') + '</b><span>' + L('प्रैक्टिकल हिस्सा (पाठ्यक्रम ', 'Practical share (curriculum ') + x.prSharePlan + '%)' + qh('prshare') + (x.prLag ? ' <b style="color:var(--red);display:inline;font-size:.72rem">⚠ ' + L('कम', 'low') + '</b>' : '') + '</span></div>' +
    '</div>' +
    // attendance + remedial
    '<details style="margin-top:10px" open><summary class="small"><b>👥 ' + L('छात्र उपस्थिति व उपचारात्मक', 'Attendance & remedial') + ' ' + qh('attendance') + '</b></summary>' +
    '<div class="pp-kpis"><div class="pp-kpi"><b>' + (x.att === null ? '—' : x.att + '%') + '</b><span>' + L('औसत उपस्थिति', 'Average attendance') + ' (' + x.held + L(' सत्र', ' sessions') + ')</span></div>' +
    '<div class="pp-kpi"><b>' + x.lowDays + '</b><span>' + L('दिन जब उपस्थिति ', 'Days attendance < ') + RULES.attendance_warn_pct + '%' + L(' से कम', '') + '</span></div>' +
    '<div class="pp-kpi"><b>' + x.remSessions + '</b><span>' + L('उपचारात्मक सत्र', 'Remedial sessions') + '</span></div>' +
    '<div class="pp-kpi"><b>' + x.remStudents + (x.remLast ? ' <small class="tiny">(' + L('पिछली बार ', 'last ') + x.remLast + ')</small>' : '') + '</b><span>' + L('उपचारात्मक छात्र (कुल बार)', 'Remedial students (total times)') + '</span></div></div>' +
    (x.last10.length ? '<p class="tiny muted" style="margin:8px 0 0">' + L('पिछले ' + x.last10.length + ' सत्रों की उपस्थिति %', 'Attendance % – last ' + x.last10.length + ' sessions') + '</p><div class="mini-bars">' + x.last10.map(function (a) { return '<i class="' + (a.a < RULES.attendance_warn_pct ? 'low' : '') + '" style="height:' + Math.max(4, a.a) + '%" title="' + fmtDate(a.d) + ': ' + a.a + '%"></i>'; }).join('') + '</div>' : '') +
    '</details>' +
    // not held
    '<details style="margin-top:6px"><summary class="small"><b>🚫 ' + L('सत्र नहीं हुए: ', 'Not held: ') + x.notHeld + '</b> ' + qh('notheld') + '</summary>' +
    (rs.length ? rs.sort(function (a, b) { return x.reasons[b] - x.reasons[a]; }).map(function (k) { return '<div class="row between small" style="padding:3px 0"><span>' + esc(reasonLabel(k)) + '</span><b>' + x.reasons[k] + '</b></div>'; }).join('') : '<p class="tiny muted">' + L('कोई नहीं', 'None') + '</p>') + '</details>' +
    // pending verification
    '<details style="margin-top:6px"' + (x.pending.length ? ' open' : '') + '><summary class="small"><b>◉ ' + L('सत्यापन बाकी LO: ', 'LOs pending verification: ') + x.pending.length + '</b> ' + qh('pending') + '' + (x.full.length ? ' · <span style="color:var(--red)">⏱ ' + x.full.length + L(' LO के घंटे पूरे, पर टॉपिक बाकी', ' LOs at full hours, topics still un-ticked') + '</span>' : '') + '</summary>' +
    (x.pending.length ? x.pending.map(function (p) { var lo = loById(s, p.id); return '<div class="lo-line"><b>' + esc(lo ? loShort(lo) : p.id) + '</b> ' + esc(lo ? loText(lo) : '') + '<div class="tiny" style="color:var(--red)">' + L('कमी: ', 'Missing: ') + esc(whyLabels(p.why).join('; ')) + '</div><div class="tiny muted">💡 ' + L('इस LO पर प्रैक्टिकल पीरियड जोड़ें या बाकी घंटे पूरे करें – शर्त पूरी होते ही यह अपने-आप सत्यापित होगा।', 'Add practical periods or the remaining hours on this LO – it verifies by itself once the condition is met.') + '</div></div>'; }).join('') : '<p class="tiny muted">' + L('कोई नहीं ✓', 'None ✓') + '</p>') +
    (x.full.length ? '<p class="tiny" style="margin-top:6px">⏱ ' + x.full.map(function (id) { var lo = loById(s, id); return esc(lo ? loShort(lo) : id); }).join(', ') + '</p>' : '') + '</details>' +
    // units → LOs
    '<details style="margin-top:6px"><summary class="small"><b>📚 ' + L('इकाई-वार प्रगति', 'Unit-wise progress') + ' ' + qh('units') + '</b> <span class="tiny muted">LO: ✓' + c.v + ' ◉' + c.c + ' ◑' + c.g + ' ◔' + c.s + ' ○' + c.n + '</span></summary>' +
    x.units.map(function (u) {
      return '<details class="unit unit-d"><summary><div class="row between small"><span><span class="chev">▸</span>Part ' + u.part + ' · ' + L('इकाई ', 'Unit ') + u.u + ': ' + esc(u.name) + '</span><b>' + u.pct + '%</b></div>' + bar(u.pct, u.status === 'v' ? '' : 'gold') +
        '<div class="tiny muted">' + u.ids.map(function (id) { return LO_ST_ICON[ST_NAME[x.eng.map[id].st]]; }).join(' ') + (u.thPct !== null ? ' · ' + L('थ्योरी ', 'theory ') + u.thPct + '%' : '') + (u.prPct !== null ? ' · ' + L('प्रैक्टिकल ', 'practical ') + u.prPct + '%' : '') + '</div></summary>' +
        u.ids.map(function (id) {
          var y = x.eng.map[id], pl = y.plan, st = ST_NAME[y.st];
          return '<div class="lo-line"><div class="row between"><span><span class="lo-dot st-' + st + '" style="width:18px;height:18px;font-size:.7rem">' + LO_ST_ICON[st] + '</span> <b>' + esc(loShort(y.lo)) + '</b></span><b>' + y.pct + '%</b></div>' +
            '<div>' + esc(loText(y.lo)) + '</div>' + bar(y.pct, y.st === 'v' ? '' : 'gold') +
            '<div class="tiny muted">' + stateLabel(st) + ' · ' + r1(y.A) + '/' + r1(pl.ph) + L(' घं.', ' h') + ' (' + L('थ्यो ', 'th ') + r1(y.thA) + '/' + r1(pl.th) + ' · ' + L('प्रै ', 'pr ') + r1(y.prA) + '/' + r1(pl.pr) + ')' + (y.n ? ' · ' + y.n + L(' सत्र', ' sessions') : '') + (y.lastDate ? ' · ' + L('अंतिम ', 'last ') + fmtDate(y.lastDate) : '') + '</div>' +
            (y.why && y.claimed ? '<div class="tiny" style="color:var(--red)">' + esc(whyLabels(y.why).join('; ')) + '</div>' : '') + '</div>';
        }).join('') + '</details>';
    }).join('') + '</details>' +
    '<div class="share-row"><button class="btn ghost sm" data-pshare="wa|' + s.id + '">💬 WhatsApp</button><button class="btn ghost sm" data-pshare="pdf|' + s.id + '">📄 PDF ' + L('डाउनलोड', 'download') + '</button><button class="btn ghost sm" data-pshare="csv|' + s.id + '">⬇ Excel (CSV)</button></div></div>';
  return h;
}

/* ================= REPORTS: WhatsApp text + PDF file (saved on the phone) ================= */
function shareWA(text) { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank'); }
function vtLine() { return (S.profile.name || S.user.name) + ' (' + S.user.uid + ') · ' + S.profile.school + ' · UDISE ' + S.profile.udise; }
function cardMinutes(f) { var m = num(f.mpp), th = 0, pr = 0, rv = 0; Object.keys(f.split || {}).forEach(function (k) { var s = f.split[k]; th += s.th * m; pr += s.pr * m; rv += s.rev * m; }); return { th: Math.round(th), pr: Math.round(pr), rev: Math.round(rv) }; }
function entryLines(f) {
  var sec = findSec(f.secId), out = [];
  if (!f.held) { out.push(L('सत्र नहीं हुआ – ', 'Not held – ') + (f.reason === 'Other' ? f.reasonOther : reasonLabel(f.reason))); return out; }
  var mm = cardMinutes(f);
  out.push(f.periods + L(' पीरियड · कुल ', ' period(s) · total ') + Math.round(num(f.mins) || f.periods * num(f.mpp)) + L(' मि. = ', ' min = ') + f.hours + L(' घंटे', ' h') + ' (' + L('थ्योरी ', 'theory ') + mm.th + L(' मि., प्रैक्टिकल ', ' min, practical ') + mm.pr + L(' मि.', ' min') + (mm.rev ? L(', उपचारात्मक ', ', remedial ') + mm.rev + L(' मि.', ' min') : '') + ')');
  (f.los || []).forEach(function (id) { var lo = sec && loById(sec, id); out.push('• ' + (lo ? loShort(lo) + ' ' + loText(lo) : id) + ((f.done || {})[id] ? ' 🎉 ' + L('LO पूरा', 'LO complete') : '')); });
  out.push(L('उपस्थित: ', 'Present: ') + f.present + '/' + f.enrolled + ' (' + L('बालक ', 'boys ') + f.presB + L(', बालिका ', ', girls ') + f.presG + ')' + (f.remN ? ' · 🩹 ' + L('उपचारात्मक छात्र ', 'remedial students ') + f.remN : ''));
  if (f.remarks) out.push(L('टिप्पणी: ', 'Remarks: ') + f.remarks);
  return out;
}
function entryText(f) {
  var sec = findSec(f.secId);
  return '*' + L('VE सत्र', 'VE session') + ' – ' + wday(f.date) + ' ' + fmtDate(f.date) + '*\n' + (sec ? secLabel(sec) : f.jrName) + '\n' + entryLines(f).join('\n') + '\n— ' + vtLine() + (f.status === 'void' ? '\n(VOID: ' + f.voidReason + ')' : '');
}
function dailyText(d) {
  var ci = S.checkins.filter(function (c) { return c.date === d; })[0], out = ['*' + L('दैनिक सारांश', 'Daily summary') + ' – ' + wday(d) + ' ' + fmtDate(d) + '*', vtLine(), '📍 Check-in: ' + (ci ? ci.time : L('नहीं', 'no'))];
  mySections().forEach(function (s) { var e = entryFor(s, d); out.push('', '*' + secLabel(s) + '*'); if (!e) out.push(L('एंट्री नहीं भरी', 'No entry')); else out = out.concat(entryLines(e)); });
  return out.join('\n');
}
function classReportText(s) {
  var x = secStats(s); if (!x) return '';
  var out = ['*' + L('पाठ्यक्रम प्रगति', 'Course progress') + ' – ' + secLabel(s) + '*', vtLine(), L('तारीख: ', 'Date: ') + fmtDate(today()), '',
    L('कवरेज: ', 'Coverage: ') + x.cov + '% · Pace: ' + (x.pace === null ? '—' : x.pace + '%') + ' · ' + { ok: L('समय पर', 'on track'), slow: L('थोड़ा पीछे', 'slightly behind'), behind: L('बहुत पीछे', 'far behind'), na: '—' }[x.status],
    L('अनुमानित समाप्ति: ', 'Projected finish: ') + (x.eta ? fmtDate(x.eta) : '—') + ' (' + L('सत्र-अंत ', 'term end ') + fmtDate(x.term.end) + ')',
    L('घंटे – थ्योरी ', 'Hours – theory ') + x.thU + '/' + x.thP + L(', प्रैक्टिकल ', ', practical ') + x.prU + '/' + x.prP,
    'LO: ' + L('सत्यापित ', 'verified ') + x.cnt.v + ', ' + L('असत्यापित ', 'unverified ') + x.cnt.c + ', ' + L('जारी ', 'going ') + x.cnt.g + ', ' + L('शुरू ', 'started ') + x.cnt.s + ', ' + L('शुरू नहीं ', 'not started ') + x.cnt.n,
    L('सत्र: ', 'Sessions: ') + x.held + L(' हुए, ', ' held, ') + x.notHeld + L(' नहीं हुए', ' not held') + ' · ' + L('उपस्थिति ', 'attendance ') + (x.att === null ? '—' : x.att + '%'),
    L('उपचारात्मक: ', 'Remedial: ') + x.remSessions + L(' सत्र, ', ' sessions, ') + x.remStudents + L(' छात्र-बार', ' student-times'), '', '*' + L('इकाई-वार', 'By unit') + '*'];
  x.units.forEach(function (u) { out.push('Part ' + u.part + ' U' + u.u + ' ' + u.name + ': ' + u.pct + '%'); });
  return out.join('\n');
}
function classReportCsv(s) {
  var x = secStats(s); if (!x) return;
  var rows = [['Class', 'Job role', 'Part', 'Unit', 'Unit name', 'LO', 'Learning outcome', 'Status', 'Progress %', 'Hours', 'Planned hours', 'Theory h', 'Planned theory', 'Practical h', 'Planned practical', 'Sessions', 'Last date', 'Verification missing']];
  x.units.forEach(function (u) { u.ids.forEach(function (id) { var y = x.eng.map[id]; rows.push([s.cls, s.jrName, u.part, u.u, u.name, loShort(y.lo), y.lo.s, stateLabel(ST_NAME[y.st]), y.pct, r1(y.A), y.plan.ph, r1(y.thA), y.plan.th, r1(y.prA), y.plan.pr, y.n, y.lastDate || '', y.claimed && y.why ? whyLabels(y.why).join('; ') : '']); }); });
  var csv = '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v === undefined || v === null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'VE_Progress_C' + s.cls + '_' + s.jr + '_' + today() + '.csv');
}
function saveBlob(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast(L('फ़ाइल डाउनलोड हुई: ', 'File downloaded: ') + name, 3500); }

/* ----- PDF: pages are drawn on a canvas (Hindi shows correctly), then packed into a real .pdf file – works offline ----- */
function PdfDoc(title) {
  var W = 1240, H = 1754, M = 80, pages = [], cv, ctx, y;
  var FONT = '"Noto Sans Devanagari","Lato",sans-serif';
  function newPage() {
    if (cv) pages.push(cv.toDataURL('image/jpeg', 0.82));
    cv = document.createElement('canvas'); cv.width = W; cv.height = H; ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#1D3256'; ctx.fillRect(0, 0, W, 14);
    ctx.font = '22px ' + FONT; ctx.fillStyle = '#777'; ctx.fillText(L('VE कोर्स ट्रैकर', 'VE Course Tracker') + ' · ' + title, M, H - 40);
    ctx.fillText(L('पृष्ठ ', 'Page ') + (pages.length + 1) + ' · ' + fmtDT(Date.now()), W - M - 330, H - 40);
    y = M;
  }
  function need(h) { if (y + h > H - 90) newPage(); }
  function wrap(text, size, maxW, bold) {
    ctx.font = (bold ? 'bold ' : '') + size + 'px ' + FONT; var words = String(text).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines.length ? lines : [''];
  }
  function text(t, size, color, bold, indent) {
    var lines = wrap(t, size, W - 2 * M - (indent || 0), bold), lh = Math.round(size * 1.45);
    lines.forEach(function (ln) { need(lh); ctx.font = (bold ? 'bold ' : '') + size + 'px ' + FONT; ctx.fillStyle = color || '#1d2433'; ctx.fillText(ln, M + (indent || 0), y + size); y += lh; });
  }
  newPage();
  var api_ = {
    h1: function (t) { text(t, 40, '#1D3256', true); y += 6; return api_; },
    h2: function (t) { y += 14; need(60); text(t, 30, '#1D3256', true); ctx.fillStyle = '#E7A740'; ctx.fillRect(M, y, 120, 4); y += 14; return api_; },
    p: function (t, color) { text(t, 25, color); return api_; },
    small: function (t) { text(t, 21, '#666'); return api_; },
    bullet: function (t) { text('•  ' + t, 24, null, false, 10); return api_; },
    gap: function (n) { y += n || 12; return api_; },
    table: function (head, rows, widths) {
      var tw = W - 2 * M, ws = widths || head.map(function () { return 1 / head.length; }), size = 21, pad = 8;
      function row(cells, bold, bg) {
        var cols = cells.map(function (c, i) { return wrap(c === undefined || c === null ? '' : c, size, ws[i] * tw - 2 * pad, bold); });
        var hgt = Math.max.apply(null, cols.map(function (c) { return c.length; })) * Math.round(size * 1.35) + 2 * pad;
        need(hgt); if (bg) { ctx.fillStyle = bg; ctx.fillRect(M, y, tw, hgt); }
        ctx.strokeStyle = '#ddd'; ctx.strokeRect(M, y, tw, hgt);
        var x0 = M; cols.forEach(function (lines, i) { ctx.font = (bold ? 'bold ' : '') + size + 'px ' + FONT; ctx.fillStyle = '#1d2433'; lines.forEach(function (ln, k) { ctx.fillText(ln, x0 + pad, y + pad + size + k * Math.round(size * 1.35)); }); x0 += ws[i] * tw; });
        y += hgt;
      }
      row(head, true, '#EEF1F8'); rows.forEach(function (r, k) { row(r, false, k % 2 ? '#FAFAF7' : null); }); y += 10; return api_;
    },
    save: function (name) {
      pages.push(cv.toDataURL('image/jpeg', 0.82));
      saveBlob(pdfFromJpegs(pages, W, H), name);
    }
  };
  return api_;
}
function pdfFromJpegs(urls, W, H) {
  var pw = 595.28, ph = 841.89, parts = [], offs = [], len = 0, enc = new TextEncoder();
  function add(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }
  function obj(n, body) { offs[n] = len; add(n + ' 0 obj\n'); body(); add('\nendobj\n'); }
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  var n = urls.length, kids = [];
  for (var i = 0; i < n; i++) kids.push((3 + i * 3) + ' 0 R');
  obj(1, function () { add('<< /Type /Catalog /Pages 2 0 R >>'); });
  obj(2, function () { add('<< /Type /Pages /Count ' + n + ' /Kids [' + kids.join(' ') + '] >>'); });
  urls.forEach(function (u, i) {
    var bin = atob(u.split(',')[1]), img = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) img[k] = bin.charCodeAt(k);
    var pg = 3 + i * 3, im = pg + 1, ct = pg + 2, cs = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
    obj(pg, function () { add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + ct + ' 0 R >>'); });
    obj(im, function () { add('<< /Type /XObject /Subtype /Image /Width ' + W + ' /Height ' + H + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + img.length + ' >>\nstream\n'); add(img); add('\nendstream'); });
    obj(ct, function () { add('<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream'); });
  });
  var total = 3 + n * 3, xref = len, x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
  for (var j = 1; j < total; j++) x += ('0000000000' + offs[j]).slice(-10) + ' 00000 n \n';
  add(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
  return new Blob(parts, { type: 'application/pdf' });
}
function pdfHeader(doc, title) { doc.h1(title).small(vtLine()).small(L('बनाया: ', 'Made: ') + fmtDT(Date.now())).gap(6); }
function entryPdf(f) {
  var sec = findSec(f.secId), doc = PdfDoc(L('सत्र', 'Session'));
  pdfHeader(doc, L('VE सत्र – ', 'VE session – ') + wday(f.date) + ' ' + fmtDate(f.date));
  doc.h2(sec ? secLabel(sec) : f.jrName); entryLines(f).forEach(function (l) { doc.p(l); });
  if (f.status === 'void') doc.p('VOID: ' + f.voidReason, '#7E1B1E');
  if ((f.warnings || []).length) { doc.h2(L('चेतावनियाँ', 'Warnings')); f.warnings.forEach(function (w) { doc.bullet(w); }); }
  doc.save('VE_Session_' + f.date + '_' + (sec ? 'C' + sec.cls : '') + '.pdf');
}
function dailyPdf(d) {
  var doc = PdfDoc(L('दैनिक सारांश', 'Daily summary')), ci = S.checkins.filter(function (c) { return c.date === d; })[0];
  pdfHeader(doc, L('दैनिक सारांश – ', 'Daily summary – ') + wday(d) + ' ' + fmtDate(d));
  doc.p('📍 Check-in: ' + (ci ? ci.time + ' (' + ci.lat + ', ' + ci.lng + ')' : L('नहीं', 'no')));
  mySections().forEach(function (s) { var e = entryFor(s, d); doc.h2(secLabel(s)); if (!e) doc.p(L('एंट्री नहीं भरी', 'No entry'), '#7E1B1E'); else entryLines(e).forEach(function (l) { doc.p(l); }); });
  doc.save('VE_Daily_' + d + '.pdf');
}
function classReportPdf(s) {
  var x = secStats(s); if (!x) return;
  var doc = PdfDoc(L('पाठ्यक्रम प्रगति', 'Course progress'));
  pdfHeader(doc, L('पाठ्यक्रम प्रगति – ', 'Course progress – ') + secLabel(s));
  doc.table([L('सूचक', 'Indicator'), L('मान', 'Value')], [
    [L('कवरेज', 'Coverage'), x.cov + '%'], ['Pace', (x.pace === null ? '—' : x.pace + '%') + ' · ' + { ok: L('समय पर', 'on track'), slow: L('थोड़ा पीछे', 'slightly behind'), behind: L('बहुत पीछे', 'far behind'), na: '—' }[x.status]],
    [L('सत्र तिथियाँ', 'Term'), fmtDate(x.term.start) + ' → ' + fmtDate(x.term.end) + (x.term.own ? ' (' + L('कक्षा की अपनी', 'own') + ')' : '')], [L('अनुमानित समाप्ति', 'Projected finish'), x.eta ? fmtDate(x.eta) : '—'],
    [L('थ्योरी घंटे', 'Theory hours'), x.thU + ' / ' + x.thP], [L('प्रैक्टिकल घंटे', 'Practical hours'), x.prU + ' / ' + x.prP + ' (' + (x.prShare === null ? '—' : x.prShare + '%') + L(' हिस्सा', ' share') + ')'],
    [L('इस सप्ताह', 'This week'), x.weekDone + ' / ' + x.weekPlan + L(' घं.', ' h')], [L('सत्र', 'Sessions'), x.held + L(' हुए · ', ' held · ') + x.notHeld + L(' नहीं हुए', ' not held')],
    [L('औसत उपस्थिति', 'Avg attendance'), x.att === null ? '—' : x.att + '% (' + x.lowDays + L(' दिन ', ' days < ') + RULES.attendance_warn_pct + '%' + L(' से कम)', ')')], [L('उपचारात्मक', 'Remedial'), x.remSessions + L(' सत्र · ', ' sessions · ') + x.remStudents + L(' छात्र-बार', ' student-times')],
    ['LO', '✓' + x.cnt.v + ' ◉' + x.cnt.c + ' ◑' + x.cnt.g + ' ◔' + x.cnt.s + ' ○' + x.cnt.n]], [0.4, 0.6]);
  doc.h2(L('इकाई-वार', 'By unit'));
  x.units.forEach(function (u) {
    doc.p('Part ' + u.part + ' · ' + L('इकाई ', 'Unit ') + u.u + ': ' + u.name + ' – ' + u.pct + '%');
    doc.table(['LO', L('स्थिति', 'Status'), L('घंटे', 'Hours'), '%'], u.ids.map(function (id) { var y = x.eng.map[id]; return [loShort(y.lo) + ' ' + loText(y.lo), stateLabel(ST_NAME[y.st]), r1(y.A) + '/' + y.plan.ph, y.pct + '%']; }), [0.55, 0.2, 0.15, 0.1]);
  });
  doc.save('VE_Progress_C' + s.cls + '_' + s.jr + '_' + today() + '.pdf');
}
function monthData(ym) {
  var t = today(), from = ym + '-01', last = vctAdd_(vctAdd_(from, 32).slice(0, 8) + '01', -1), to = last > t ? t : last;
  var ck = vctCheckinStats(S.checkins, from < setupDate() ? setupDate() : from, to, RULES), rows = [];
  mySections().forEach(function (s) {
    var list = sessionsOf(s).filter(function (f) { return f.date >= from && f.date <= to; }), held = list.filter(function (f) { return f.held; });
    var th = 0, pr = 0, rv = 0, pres = 0, poss = 0, rem = 0, done = 0, rs = {};
    held.forEach(function (f) { var tt = kpSessionTotals(f); th += tt.th; pr += tt.pr; rv += tt.rev; pres += num(f.present); poss += num(f.enrolled); rem += num(f.remN); Object.keys(f.done || {}).forEach(function () { done++; }); });
    list.filter(function (f) { return !f.held; }).forEach(function (f) { rs[f.reason] = (rs[f.reason] || 0) + 1; });
    rows.push({ s: s, held: held.length, not: list.length - held.length, th: r1(th), pr: r1(pr), rv: r1(rv), att: poss ? pct(pres, poss) : null, rem: rem, done: done, reasons: rs });
  });
  return { ym: ym, from: from, to: to, ck: ck, rows: rows };
}
function monthName(ym) { var d = new Date(ym + '-01T00:00:00'); return d.toLocaleDateString(LANG === 'en' ? 'en-IN' : 'hi-IN', { month: 'long', year: 'numeric' }); }
function monthText(D) {
  var out = ['*' + L('मासिक रिपोर्ट', 'Monthly report') + ' – ' + monthName(D.ym) + '*', vtLine(), '📍 Check-in: ' + D.ck.days + '/' + D.ck.work + L(' कार्य-दिवस (', ' working days (') + D.ck.pct + '%)'];
  D.rows.forEach(function (r) {
    out.push('', '*' + secLabel(r.s) + '*', L('सत्र: ', 'Sessions: ') + r.held + L(' हुए, ', ' held, ') + r.not + L(' नहीं हुए', ' not held') + (Object.keys(r.reasons).length ? ' (' + Object.keys(r.reasons).map(function (k) { return reasonLabel(k) + ' ' + r.reasons[k]; }).join(', ') + ')' : ''),
      L('घंटे: थ्योरी ', 'Hours: theory ') + r.th + L(', प्रैक्टिकल ', ', practical ') + r.pr + L(', उपचारात्मक ', ', remedial ') + r.rv, L('उपस्थिति: ', 'Attendance: ') + (r.att === null ? '—' : r.att + '%') + ' · ' + L('उपचारात्मक छात्र-बार: ', 'remedial student-times: ') + r.rem + ' · ' + L('LO पूरे हुए: ', 'LOs completed: ') + r.done);
  });
  return out.join('\n');
}
function monthPdf(D) {
  var doc = PdfDoc(L('मासिक रिपोर्ट', 'Monthly report'));
  pdfHeader(doc, L('मासिक रिपोर्ट – ', 'Monthly report – ') + monthName(D.ym));
  doc.p('📍 Check-in: ' + D.ck.days + ' / ' + D.ck.work + L(' कार्य-दिवस (', ' working days (') + D.ck.pct + '%)');
  doc.table([L('कक्षा', 'Class'), L('सत्र हुए', 'Held'), L('नहीं', 'Not'), L('थ्यो. घं.', 'Th h'), L('प्रै. घं.', 'Pr h'), L('उप. घं.', 'Rem h'), L('उपस्थिति', 'Att.'), L('उप. छात्र', 'Rem st.'), L('LO पूरे', 'LO done')],
    D.rows.map(function (r) { return [L('कक्षा ', 'Class ') + r.s.cls + ' ' + r.s.jrName, r.held, r.not, r.th, r.pr, r.rv, r.att === null ? '—' : r.att + '%', r.rem, r.done]; }), [0.28, 0.08, 0.07, 0.09, 0.09, 0.09, 0.1, 0.1, 0.1]);
  D.rows.forEach(function (r) { var k = Object.keys(r.reasons); if (k.length) doc.small(L('कक्षा ', 'Class ') + r.s.cls + ' ' + r.s.jrName + ' – ' + L('सत्र न होने के कारण: ', 'not-held reasons: ') + k.map(function (c) { return reasonLabel(c) + ' ' + r.reasons[c]; }).join(', ')); });
  doc.save('VE_Monthly_' + D.ym + '.pdf');
}
function monthlyReportModal() {
  var t = today(), months = [t.slice(0, 7)], d = new Date(t.slice(0, 8) + '01T00:00:00');
  for (var i = 1; i < 3; i++) { d.setMonth(d.getMonth() - 1); months.push(isoDate(d).slice(0, 7)); }
  var cur = months[0];
  modal('<h2>🗓 ' + L('मासिक रिपोर्ट', 'Monthly report') + '</h2>' + chipRow('mon', months.map(function (m) { return [m, monthName(m)]; }), cur) + '<div id="monBox"></div>' +
    '<div class="share-row"><button class="btn ghost" id="mWa">💬 WhatsApp</button><button class="btn ghost" id="mPdf">📄 PDF ' + L('डाउनलोड', 'download') + '</button></div><div class="btns"><button class="btn" id="mX">' + L('बंद करें', 'Close') + '</button></div>', function (b) {
    function draw() { var D = monthData(cur); $('#monBox', b).innerHTML = '<pre class="small" style="white-space:pre-wrap;background:var(--pearl);padding:8px;border-radius:8px;max-height:46vh;overflow:auto">' + esc(monthText(D).replace(/\*/g, '')) + '</pre>'; }
    bindChipRow(b, 'mon', function (v) { cur = v; draw(); }); draw();
    $('#mWa', b).onclick = function () { shareWA(monthText(monthData(cur))); };
    $('#mPdf', b).onclick = function () { monthPdf(monthData(cur)); };
    $('#mX', b).onclick = closeModal;
  });
}
function dailySummaryModal() {
  var t = today(), dates = [t, addDays(t, -1), addDays(t, -2)], cur = t;
  modal('<h2>📋 ' + L('दैनिक सारांश', 'Daily summary') + ' ' + qh('daily') + '</h2>' + chipRow('dd', dates.map(function (d, k) { return [d, (k === 0 ? L('आज', 'Today') : k === 1 ? L('कल', 'Yesterday') : wday(d)) + ' ' + fmtDate(d).slice(0, 5)]; }), cur) + '<div id="ddBox"></div>' +
    '<div class="share-row"><button class="btn ghost" id="dWa">💬 WhatsApp</button><button class="btn ghost" id="dPdf">📄 PDF ' + L('डाउनलोड', 'download') + '</button></div><div class="btns"><button class="btn" id="dX">' + L('बंद करें', 'Close') + '</button></div>', function (b) {
    function draw() { $('#ddBox', b).innerHTML = '<pre class="small" style="white-space:pre-wrap;background:var(--pearl);padding:8px;border-radius:8px;max-height:46vh;overflow:auto">' + esc(dailyText(cur).replace(/\*/g, '')) + '</pre>'; }
    bindChipRow(b, 'dd', function (v) { cur = v; draw(); }); draw();
    $('#dWa', b).onclick = function () { shareWA(dailyText(cur)); };
    $('#dPdf', b).onclick = function () { dailyPdf(cur); };
    $('#dX', b).onclick = closeModal;
  });
}

/* ================= COMMENTS from Admin / State (Open → Replied → Closed) ================= */
function inbox() { return S.inbox || { comments: [], tickets: [] }; }
function fetchInbox() {
  if (!apiReady() || !S.user || S.user.demo || !isOnline() || S.authError) return Promise.resolve();
  return api('inbox', {}, 30000).then(function (r) { if (r && r.ok) { S.inbox = { comments: r.comments || [], tickets: r.tickets || [], at: Date.now() }; return kvSet('inbox', S.inbox); } }).catch(function () {});
}
function commentStatus(c) {
  if (c.status === 'Open') { var lastAdmin = (c.msgs || []).filter(function (m) { return m.role !== 'VT'; }).map(function (m) { return m.at; }).sort().pop() || c.created; if (Date.now() - new Date(lastAdmin).getTime() > (RULES.comment_overdue_days || 3) * 864e5) return 'Overdue'; }
  return c.status;
}
function statusText(st) { return { Open: L('खुली – आपका जवाब बाकी', 'Open – your reply due'), Overdue: L('समय निकल गया – जवाब दें', 'Overdue – please reply'), Replied: L('आपने जवाब दिया', 'You replied'), Answered: L('जवाब आया', 'Answered'), Closed: L('बंद', 'Closed') }[st] || st; }
function pendingReplies(id) { return S.outbox.filter(function (o) { return o.kind === 'record' && o.record && (o.record.type === 'creply' && o.record.cid === id || o.record.type === 'treply' && o.record.tid === id); }).map(function (o) { return o.record; }); }
function homeCommentsHtml() {
  var open = inbox().comments.filter(function (c) { return c.status !== 'Closed'; });
  if (!open.length) return '';
  return '<div class="card" style="border-left:5px solid var(--gold)"><div class="row between"><b>💬 ' + L('अधिकारियों की टिप्पणियाँ', 'Comments from officials') + '</b><span class="badge-n">' + open.length + '</span></div>' +
    open.slice(0, 5).map(function (c) { var st = commentStatus(c); return '<div class="list-item" data-cm="' + esc(c.id) + '"><div class="grow"><b class="small">' + esc(c.fromName || c.from) + '</b> <span class="tiny muted">' + esc(c.fromRole || '') + ' · ' + fmtDT(c.created) + '</span><div class="small">' + esc(String(c.text).slice(0, 90)) + (String(c.text).length > 90 ? '…' : '') + '</div></div><span class="st-pill st-' + st + '">' + esc(statusText(st)) + '</span></div>'; }).join('') + '</div>';
}
function threadHtml(msgs) { return '<div class="thread">' + msgs.map(function (m) { return '<div class="msg' + (m.role === 'VT' ? ' me' : '') + '"><div class="w">' + esc(m.role === 'VT' ? L('आप', 'You') : (m.name || m.by) + (m.role ? ' · ' + m.role : '')) + ' · ' + fmtDT(m.at) + (m.pending ? ' · ⏳ ' + L('sync बाकी', 'sync pending') : '') + (m.action && m.action !== 'reply' && m.action !== 'created' ? ' · ' + esc(m.action) : '') + '</div>' + esc(m.text || '') + '</div>'; }).join('') + '</div>'; }
function commentModal(id) {
  var c = inbox().comments.filter(function (x) { return x.id === id; })[0]; if (!c) return;
  var msgs = (c.msgs || []).concat(pendingReplies(id).map(function (r) { return { role: 'VT', text: r.text, at: r.created, pending: true }; })), st = commentStatus(c);
  modal('<h2>💬 ' + L('टिप्पणी', 'Comment') + '</h2><p class="small"><span class="st-pill st-' + st + '">' + esc(statusText(st)) + '</span> <span class="tiny muted">#' + esc(c.id) + '</span></p>' + threadHtml(msgs) +
    (c.status !== 'Closed' ? '<label>' + L('आपका जवाब', 'Your reply') + '</label><textarea id="cmTxt" maxlength="1000"></textarea>' : '<p class="tiny muted">' + L('यह टिप्पणी बंद हो चुकी है।', 'This comment is closed.') + '</p>') +
    '<div class="btns"><button class="btn ghost" id="cmX">' + L('बंद करें', 'Close') + '</button>' + (c.status !== 'Closed' ? '<button class="btn teal" id="cmSend">' + L('जवाब भेजें', 'Send reply') + '</button>' : '') + '</div>', function (b) {
    $('#cmX', b).onclick = closeModal;
    var sb = $('#cmSend', b); if (sb) sb.onclick = function () {
      var t = $('#cmTxt', b).value.trim(); if (t.length < 2) return toast(L('जवाब लिखें', 'Write a reply'));
      enqueue({ kind: 'record', record: { id: newId('CRP'), type: 'creply', cid: c.id, text: t, created: new Date().toISOString() } }).then(function () {
        c.status = 'Replied'; kvSet('inbox', S.inbox); closeModal(); toast(L('जवाब भेजा ✓', 'Reply sent ✓')); if (curTab() === 'home') viewHome();
      });
    };
  });
}

/* ================= COMPLAINT / SUGGESTIONS (Settings → one page; Open → Answered → Closed) ================= */
function myTickets() {
  var srv = {}; inbox().tickets.forEach(function (t) { srv[t.id] = t; });
  var local = S.forms.filter(function (f) { return f.type === 'ticket'; });
  var out = local.map(function (f) { return Object.assign({}, f, srv[f.id] || { status: 'Open', msgs: [{ role: 'VT', text: f.text, at: f.created, pending: f.sync !== 'synced' }] }); });
  inbox().tickets.forEach(function (t) { if (!local.some(function (f) { return f.id === t.id; })) out.push(t); });
  return out.sort(function (a, b) { return String(b.created) < String(a.created) ? -1 : 1; });
}
function catLabel(code) { var c = COMPLAINT_CATS.filter(function (x) { return x[0] === code; })[0]; return c ? LL(c[1]) : code; }
function viewTickets() {
  var list = myTickets();
  render(formHead(L('शिकायत / सुझाव', 'Complaint / Suggestions')) + '<p class="small muted">' + qh('tickets') + ' ' + L('ऐप की समस्या, लॉगिन, पाठ्यक्रम, शिकायत या सुझाव – यहाँ लिखें। जवाब इसी पेज पर आएगा।', 'App problem, login, curriculum, complaint or suggestion – write here. The reply comes on this page.') + '</p>' +
    '<button class="btn teal block" id="tkNew" style="min-height:50px">＋ ' + L('नई शिकायत / सुझाव', 'New complaint / suggestion') + '</button>' +
    '<div class="card" style="margin-top:12px">' + (list.length ? list.map(function (t) {
      return '<div class="list-item" data-tk="' + esc(t.id) + '"><div class="grow"><b class="small">' + esc(t.subject || catLabel(t.cat)) + '</b><div class="tiny muted">' + esc(catLabel(t.cat)) + ' · ' + fmtDT(t.created) + ' · #' + esc(String(t.id).slice(-6)) + '</div></div><span class="st-pill st-' + esc(t.status) + '">' + esc(statusText(t.status)) + '</span></div>';
    }).join('') : '<p class="muted small">' + L('अभी कुछ नहीं भेजा।', 'Nothing sent yet.') + '</p>') + '</div>');
  $('#fBack').onclick = function () { route('#settings'); };
  $('#tkNew').onclick = newTicketModal;
  $$('[data-tk]').forEach(function (r) { r.onclick = function () { ticketModal(r.dataset.tk); }; });
}
function newTicketModal() {
  var d = { cat: '', shot: null };
  modal('<h2>' + L('नई शिकायत / सुझाव', 'New complaint / suggestion') + '</h2><label>' + L('प्रकार', 'Type') + ' <span class="req">*</span></label>' + chipRow('tcat', COMPLAINT_CATS.map(function (c) { return [c[0], LL(c[1])]; }), '') +
    '<label>' + L('विषय', 'Subject') + ' <span class="req">*</span></label><input id="tkSub" maxlength="80"><label>' + L('पूरी बात लिखें', 'Details') + ' <span class="req">*</span></label><textarea id="tkTxt" maxlength="1500"></textarea>' +
    '<input type="file" id="tkCam" accept="image/*" class="hidden"><button class="btn ghost sm" id="tkShot" style="margin-top:8px">📷 ' + L('स्क्रीनशॉट / फ़ोटो जोड़ें', 'Add screenshot / photo') + ' <span id="tkReq" class="req"></span></button><div id="tkPrev"></div>' +
    '<div class="btns"><button class="btn ghost" id="tkNo">✕ ' + L('रद्द करें', 'Cancel') + '</button><button class="btn teal" id="tkOk">' + L('भेजें', 'Send') + '</button></div>', function (b) {
    bindChipRow(b, 'tcat', function (v) { d.cat = v; $('#tkReq', b).textContent = v === 'Suggestion' ? L('(वैकल्पिक)', '(optional)') : '* ' + L('ज़रूरी', 'required'); });
    $('#tkShot', b).onclick = function () { $('#tkCam', b).click(); };
    $('#tkCam', b).onchange = function () { var f = this.files[0]; if (f) compressImage(f, 900, 0.6).then(function (u) { d.shot = u; $('#tkPrev', b).innerHTML = '<img class="photo-prev" src="' + u + '">'; }); };
    $('#tkNo', b).onclick = closeModal;
    $('#tkOk', b).onclick = function () {
      var sub = $('#tkSub', b).value.trim(), txt = $('#tkTxt', b).value.trim();
      if (!d.cat) return toast(L('प्रकार चुनें', 'Choose a type')); if (sub.length < 3) return toast(L('विषय लिखें', 'Write a subject')); if (txt.length < 10) return toast(L('कम से कम 10 अक्षर लिखें', 'Write at least 10 characters'));
      if (d.cat !== 'Suggestion' && !d.shot) return toast(L('स्क्रीनशॉट या फ़ोटो जोड़ना ज़रूरी है (सुझाव को छोड़कर)', 'A screenshot or photo is required (except for a suggestion)'), 3500);
      var rec = { id: newId('TKT'), type: 'ticket', vt: S.user.uid, udise: S.profile.udise, cat: d.cat, subject: sub, text: txt, shot: d.shot, created: new Date().toISOString(), status: 'submitted', sync: 'pending', appVer: CFG.APP_VERSION };
      saveForm(rec).then(function () { return enqueue({ kind: 'record', ref: { store: 'forms', id: rec.id } }); }).then(function () { closeModal(); toast(L('भेजा गया ✓', 'Sent ✓')); viewTickets(); });
    };
  });
}
function ticketModal(id) {
  var t = myTickets().filter(function (x) { return x.id === id; })[0]; if (!t) return;
  var msgs = (t.msgs || []).concat(pendingReplies(id).map(function (r) { return { role: 'VT', text: r.text + (r.close ? ' (' + L('बंद किया', 'closed') + ')' : ''), at: r.created, pending: true }; }));
  modal('<h2>' + esc(t.subject || catLabel(t.cat)) + '</h2><p class="small"><span class="st-pill st-' + esc(t.status) + '">' + esc(statusText(t.status)) + '</span> <span class="tiny muted">' + esc(catLabel(t.cat)) + ' · #' + esc(String(t.id).slice(-6)) + '</span></p>' +
    (t.shotUrl || (t.shot && String(t.shot).indexOf('data:') === 0) ? '<img class="photo-prev" src="' + esc(t.shot && String(t.shot).indexOf('data:') === 0 ? t.shot : '') + '" onerror="this.remove()">' : '') + threadHtml(msgs) +
    (t.status !== 'Closed' ? '<label>' + L('आगे लिखें (वैकल्पिक)', 'Add a message (optional)') + '</label><textarea id="tkR" maxlength="1000"></textarea>' : '') +
    '<div class="btns"><button class="btn ghost" id="tkX">' + L('बंद करें', 'Close') + '</button>' + (t.status !== 'Closed' ? '<button class="btn ghost" id="tkSend">' + L('भेजें', 'Send') + '</button><button class="btn teal" id="tkDone">✓ ' + L('समाधान हुआ – बंद करें', 'Solved – close') + '</button>' : '') + '</div>', function (b) {
    $('#tkX', b).onclick = closeModal;
    function send(close) {
      var txt = ($('#tkR', b).value || '').trim(); if (!close && txt.length < 2) return toast(L('संदेश लिखें', 'Write a message'));
      enqueue({ kind: 'record', record: { id: newId('TRP'), type: 'treply', tid: t.id, text: txt || L('समाधान हुआ', 'Solved'), close: !!close, created: new Date().toISOString() } }).then(function () {
        var srv = inbox().tickets.filter(function (x) { return x.id === t.id; })[0]; if (srv) { srv.status = close ? 'Closed' : 'Open'; kvSet('inbox', S.inbox); }
        closeModal(); toast(L('भेजा ✓', 'Sent ✓')); viewTickets();
      });
    }
    var sd = $('#tkSend', b); if (sd) sd.onclick = function () { send(false); };
    var dn = $('#tkDone', b); if (dn) dn.onclick = function () { send(true); };
  });
}

/* ================= SETTINGS (Kaushal Pragati options except PIN and monthly survey) ================= */
var WHATS_NEW = {
  '2.7.0': ['"रिपोर्ट": साप्ताहिक / मासिक / वार्षिक – पिछला रिकॉर्ड और LO / इकाई / घंटे की स्थिति के साथ|"Report": weekly / monthly / yearly – with the past record and LO / unit / hours status', '"मेरी एंट्री" में पिछला रिकॉर्ड भी|"My entries" also shows the past record'],
  '2.6.0': ['पिछला रिकॉर्ड: महीने में कितनी कक्षाएँ और कितने period – उपलब्ध घंटे period से|Past record: classes and periods per month – available hours from periods', 'पहले लॉगिन पर पासवर्ड बदलना ज़रूरी नहीं (सेटिंग्स से बदलें)|No forced password change on first login (change it in Settings)',
    'हर कक्षा कार्ड पर "आज क्या पढ़ाना है"|"Teach today" on each class card', 'ऊपर "अ+" बटन – अक्षर बड़े करें|"अ+" button at the top – bigger text', 'रोज़ के फ़ॉर्म में कम "?" – पूरी मदद सेटिंग्स → मदद में|Fewer "?" on the daily form – full help in Settings → Help'],
  '2.5.0': ['पिछला रिकॉर्ड: आखिरी भरा महीना ही मौजूदा स्थिति है – स्थिति कम करने पर घंटे व प्रगति भी घटती है (Submit से पहले चेतावनी)|Past record: the last month filled is the current position – lowering a status lowers hours and progress too (warning before Submit)'],
  '2.4.1': ['पिछला रिकॉर्ड: पूरा / आंशिक / शुरू नहीं – कोई भी विकल्प कभी भी चुन सकते हैं|Past record: Done / Partial / Not started – any choice can be picked at any time'],
  '2.4.0': ['पिछला रिकॉर्ड: Submit के बाद होम पर लौटते हैं|Past record: back to Home after each Submit', 'पिछले महीनों में पूरी इकाई / LO / टॉपिक आगे के महीनों में नहीं दिखते (ऊपर सूची में देख सकते हैं)|Units / LOs / topics completed earlier are hidden in later months (see the list at the top)',
    'इकाई, LO और टॉपिक अलग रंग में|Units, LOs and topics in different colours', 'पूरा से आंशिक: पहले "शुरू नहीं" चुनें|Done to partial: choose "not started" first', 'पुराने महीने में स्थिति कम की तो आगे के महीने दोबारा भरने होंगे (तब तक डैशबोर्ड पर नहीं गिने जाते)|Lowering a status in an earlier month holds the later months until they are submitted again'],
  '2.3.1': ['पिछला रिकॉर्ड पेज Admin की तारीखों पर सही खुलता है|Past record page now opens on the Admin dates', 'पीरियड प्रकार "आधा-आधा" का नाम अब "मिश्रित"|Period type "Half-half" is now "Mix"'],
  '2.3.0': ['पिछला रिकॉर्ड (अप्रैल–दिसंबर): तय दिनों में होम पर – महीने-वार इकाई / LO / टॉपिक|Past record (April–December): on Home during the set days – month by month units / LOs / topics',
    'सत्र-अंत (कक्षा 9/11 और 10/12) अब Admin तय करते हैं – प्रगति में "सत्र-अंत तक पूरा होगा?"|Term end (Class 9/11 and 10/12) set by Admin – Progress shows "Will it finish by term end?"'],
  '2.2.0': ['नई कक्षा में सवाल: "सामान्यतः प्रत्येक सप्ताह VE की कितनी कक्षाएँ चलती है?" और "सामान्यतः प्रत्येक Period कितने मिनट का होता है?"|New-class questions reworded (classes per week, minutes per period)',
    'रोज़ के सत्र में: "आज कितने period संचालित किए गए?" और "कुल कितने मिनट पढ़ाया गया?" – कुल मिनट सभी पीरियड में बराबर बँटते हैं|Daily session asks periods held today and total minutes taught – minutes are shared equally across periods',
    'Period के मिनट अब डिफ़ॉल्ट 45|Default period length is now 45 minutes', 'VTP और स्कूल सूची अब Admin से अपडेट होती है|VTP and school lists are now updated from the Admin app'],
  '2.1.0': ['सेक्शन (A/B/C) हटाया – कक्षा = जॉब रोल + कक्षा|Section (A/B/C) removed – a class = job role + grade', 'सेक्टर अब ड्रॉप-डाउन में|Sector is now a dropdown', 'कार्य-दिवस Admin तय करते हैं (हर महीने) – Check-in % उसी से|Working days set by Admin per month – check-in % uses them',
    '"LO पूरा" बटन हटाया – सभी टॉपिक टिक + घंटे पूरे होने पर LO अपने-आप पूरा|"LO complete" button removed – an LO completes by itself when all topics are ticked and hours are met', 'सिर्फ़ आज या कल की एंट्री; तारीख के ऊपर नोट|Only today or yesterday; a note above the date',
    'शिकायत में स्क्रीनशॉट ज़रूरी (सुझाव छोड़कर)|Screenshot required in complaints (not suggestions)', '"सहेजें" की जगह "Submit"; PDF = डाउनलोड|"Save" is now "Submit"; PDF = download', 'हर जगह "?" – क्या है, कैसे भरें, कैसे पढ़ें|"?" everywhere – what it is, how to fill, how to read'],
  '2.0.0': ['उपस्थिति में VE नामांकन (बालक, बालिका, कुल) दिखता है|VE enrolment (boys, girls, total) shown in attendance', 'पीरियड प्रकार के नीचे छोटा नोट; "दोहराना" अब "उपचारात्मक" – कितने छात्रों को पढ़ाया, यह भी भरें|Short note under each period type; "Revision" is now "Remedial" with a student count',
    'हर फ़ॉर्म में ← वापस और रद्द करें|Back and Cancel on every form', 'प्रगति: इकाई → LO खोलें, Pace, अनुमानित समाप्ति, उपस्थिति, उपचारात्मक, Check-in, सत्र न होने के कारण, सत्यापन बाकी LO|Progress: units → LOs, pace, projected finish, attendance, remedial, check-in, not-held reasons, LOs pending verification',
    'WhatsApp और PDF: हर एंट्री, दैनिक सारांश, कक्षा प्रगति, मासिक रिपोर्ट|WhatsApp and PDF: each entry, daily summary, class progress, monthly report', 'सेटिंग्स, शिकायत / सुझाव, अधिकारियों की टिप्पणियाँ, अपडेट पॉप-अप|Settings, complaint / suggestions, comments from officials, update pop-up'],
  '1.0.0': ['पहला संस्करण: Check-in (सेल्फ़ी + लोकेशन) और दैनिक सत्र|First version: check-in (selfie + location) and daily session']
};
function viewSettings() {
  if (!LOGGED_IN) return;
  var p = S.profile || {}, fs = localStorage.getItem('kp_fs') || 'n', hc = localStorage.getItem('kp_hc') === '1', th = document.documentElement.getAttribute('data-theme') || 'light';
  var photos = S.checkins.filter(function (c) { return c.selfie && String(c.selfie).indexOf('data:') === 0; }).length + S.forms.filter(function (f) { return f.shot && String(f.shot).indexOf('data:') === 0; }).length;
  var openT = myTickets().filter(function (t) { return t.status === 'Answered'; }).length, notif = window.Notification ? Notification.permission : 'unsupported';
  var row = function (id, ic, txt, sub) { return '<div class="set-row" id="' + id + '"><span class="ic">' + ic + '</span><div class="grow">' + txt + (sub ? '<div class="tiny muted">' + sub + '</div>' : '') + '</div><span class="muted">›</span></div>'; };
  render('<h1>' + L('सेटिंग्स', 'Settings') + '</h1>' +
    '<div class="card set-sec"><h2>👤 ' + L('प्रोफ़ाइल', 'Profile') + '</h2><p class="small"><b>' + esc(p.name || S.user.name) + '</b> · ' + esc(S.user.uid) + '<br>' + esc(p.school || '') + '<br><span class="muted">' + esc(p.district || '') + ' · ' + esc(p.vtp || '') + '</span></p>' +
    (S.user.demo ? '<div class="alert">' + L('डेमो मोड – डेटा सर्वर पर नहीं जा रहा', 'Demo mode – data is not going to the server') + '</div>' : '') +
    row('stSetup', '🏫', L('मेरी जानकारी / कक्षाएँ बदलें', 'Edit my details / classes')) + row('stPw', '🔑', L('पासवर्ड बदलें', 'Change password')) + (S.user && S.user.pwNote ? '<p class="tiny" style="margin:4px 0 0;color:var(--gold-d,#8a5a00)">ℹ ' + L('आपका पासवर्ड अभी शुरुआती है – बदलना बेहतर है।', 'Your password is still the starting one – changing it is better.') + '</p>' : '') + '</div>' +
    '<div class="card set-sec"><h2>🎨 ' + L('भाषा व रूप', 'Language & look') + '</h2><label>' + L('भाषा', 'Language') + '</label><div class="seg" id="stLang"><button data-v="hi" class="' + (LANG === 'hi' ? 'on' : '') + '">हिंदी</button><button data-v="en" class="' + (LANG === 'en' ? 'on' : '') + '">English</button></div>' +
    '<label>' + L('थीम', 'Theme') + '</label><div class="seg" id="stTheme"><button data-v="light" class="' + (th !== 'dark' ? 'on' : '') + '">☀ ' + L('लाइट', 'Light') + '</button><button data-v="dark" class="' + (th === 'dark' ? 'on' : '') + '">🌙 ' + L('डार्क', 'Dark') + '</button></div>' +
    '<label>' + L('अक्षर का आकार', 'Text size') + '</label><div class="seg" id="stFs">' + [['n', 'सामान्य|Normal'], ['l', 'बड़ा|Large'], ['xl', 'और बड़ा|Larger']].map(function (x) { return '<button data-v="' + x[0] + '" class="' + (fs === x[0] ? 'on' : '') + '">' + LL(x[1]) + '</button>'; }).join('') + '</div>' +
    '<label class="tick" style="margin-top:10px"><input type="checkbox" id="stHc"' + (hc ? ' checked' : '') + '> ' + L('ज़्यादा contrast (तेज़ धूप / कम रोशनी)', 'High contrast (bright sun / dim rooms)') + '</label></div>' +
    '<div class="card set-sec"><h2>🔔 ' + L('अनुस्मारक सूचना', 'Reminder notification') + ' ' + qh('reminder') + '</h2><p class="small muted">' + L('हर ' + RULES.reminder_hours + ' घंटे में कोई एंट्री न हो या डेटा sync न हुआ हो तो फ़ोन पर सूचना।', 'A phone notification if there is no entry or data is unsynced for ' + RULES.reminder_hours + ' hours.') + '</p>' +
    (notif === 'unsupported' ? '<p class="small">' + L('यह फ़ोन सूचना सपोर्ट नहीं करता', 'This phone does not support notifications') + '</p>' : notif === 'granted' ? '<p class="small">✓ ' + L('चालू है', 'On') + '</p>' : '<button class="btn ghost sm" id="stNotif">' + L('चालू करें', 'Turn on') + '</button>') + '</div>' +
    '<div class="card set-sec"><h2>↻ ' + L('डेटा सिंक', 'Data sync') + ' ' + qh('sync') + '</h2><p class="small">' + L('बाकी रिकॉर्ड: ', 'Pending records: ') + '<b>' + S.outbox.length + '</b><br>' + L('अंतिम sync: ', 'Last sync: ') + (S.lastSync ? fmtDT(S.lastSync) : '—') +
    (S.outbox.some(function (o) { return o.lastError; }) ? '<br><span style="color:var(--red)">' + L('अंतिम त्रुटि: ', 'Last error: ') + esc(S.outbox.filter(function (o) { return o.lastError; })[0].lastError) + '</span>' : '') + '</p><button class="btn ghost sm" id="stSync">↻ ' + L('अभी sync करें', 'Sync now') + '</button></div>' +
    '<div class="card set-sec"><h2>💾 ' + L('ऑफ़लाइन डेटा', 'Offline data') + ' ' + qh('backup') + '</h2>' + row('stBackup', '⬇', L('बैकअप फ़ाइल डाउनलोड करें', 'Download backup file')) + row('stRestore', '⤓', L('सर्वर से डेटा वापस लाएँ', 'Restore data from server')) + '</div>' +
    '<div class="card set-sec"><h2>❓ ' + L('मदद व संपर्क', 'Help & contact') + '</h2>' + row('stHelp', '📖', L('मदद', 'Help')) + row('stNew', '🆕', L('नया क्या है', 'What\'s new')) +
    row('stTk', '📝', L('शिकायत / सुझाव', 'Complaint / Suggestions') + (openT ? ' <span class="badge-n">' + openT + '</span>' : ''), L('जवाब इसी पेज पर आता है', 'Replies come on this page')) + '</div>' +
    '<div class="card set-sec"><h2>📱 ' + L('फ़ोन की जगह', 'Phone storage') + ' ' + qh('photos') + '</h2><p class="small">' + L('फ़ोन में रखी फ़ोटो: ', 'Photos kept on phone: ') + '<b>' + photos + '</b></p><p class="tiny muted">' + L('30 दिन से पुरानी, sync हो चुकी फ़ोटो फ़ोन से हटती हैं (हर सप्ताह अपने-आप) – सर्वर पर सुरक्षित रहती हैं।', 'Synced photos older than 30 days are removed from the phone (weekly, automatically) – they stay safe on the server.') + '</p><button class="btn ghost sm" id="stClean">' + L('अभी साफ़ करें', 'Clean now') + '</button></div>' +
    '<div class="card set-sec"><h2>ℹ ' + L('ऐप के बारे में', 'About the app') + ' ' + qh('about') + '</h2><p class="small">' + L('VE कोर्स ट्रैकर – संस्करण ', 'VE Course Tracker – version ') + '<b>' + CFG.APP_VERSION + '</b><br>' +
    L('पाठ्यक्रम: ', 'Curriculum: ') + S.jobroles.length + L(' जॉब रोल', ' job roles') + ' · ' + L('पाठ्यक्रम संस्करण: ', 'curriculum version: ') + esc(verText(S.srv && S.srv.curVer)) + '<br>' + L('नियम संस्करण: ', 'rules version: ') + esc(verText(S.srv && S.srv.rulesVer)) + '</p>' +
    row('stUpd', '🆕', L('अपडेट जाँचें', 'Check for update')) + row('stBoot', '⟳', L('नियम व पाठ्यक्रम अभी लाएँ', 'Fetch rules & curriculum now')) + row('stResend', '⇪', L('सारा डेटा दोबारा भेजें', 'Resend all data')) +
    '<button class="btn red block" id="stOut" style="margin-top:12px">⎋ ' + L('लॉगआउट', 'Log out') + '</button></div>');
  $('#stSetup').onclick = function () { route('#setup'); };
  $('#stPw').onclick = changePasswordModal;
  $$('#stLang button').forEach(function (b) { b.onclick = function () { LANG = b.dataset.v; localStorage.setItem('vct_lang', LANG); applyStaticLang(); viewSettings(); }; });
  $$('#stTheme button').forEach(function (b) { b.onclick = function () { localStorage.setItem('vct_theme', b.dataset.v); document.documentElement.setAttribute('data-theme', b.dataset.v); viewSettings(); }; });
  $$('#stFs button').forEach(function (b) { b.onclick = function () { localStorage.setItem('kp_fs', b.dataset.v); applyDisplay(); viewSettings(); }; });
  $('#stHc').onchange = function () { localStorage.setItem('kp_hc', this.checked ? '1' : '0'); applyDisplay(); };
  var nb = $('#stNotif'); if (nb) nb.onclick = function () { Notification.requestPermission().then(function () { viewSettings(); }); };
  $('#stSync').onclick = function () { syncNow(true).then(fetchInbox).then(function () { if (curTab() === 'settings') viewSettings(); }); };
  $('#stBackup').onclick = downloadBackup;
  $('#stRestore').onclick = restoreModal;
  $('#stHelp').onclick = helpModal;
  $('#stNew').onclick = function () { whatsNewModal(); };
  $('#stTk').onclick = function () { route('#tickets'); };
  $('#stClean').onclick = function () { cleanPhotos(true); };
  $('#stUpd').onclick = function () { if (window.VCTU) VCTU.check(true); };
  $('#stBoot').onclick = function () { if (!needOnline()) return; toast(L('ला रहे हैं…', 'Fetching…')); bootstrap(true).then(function (ok) { toast(ok ? L('नियम व पाठ्यक्रम अपडेट ✓', 'Rules & curriculum updated ✓') : L('नहीं हो सका – इंटरनेट/सर्वर जाँचें', 'Could not update – check internet/server')); viewSettings(); }); };
  $('#stResend').onclick = resendAll;
  $('#stOut').onclick = logout;
}
function verText(v) { var n = Number(v); return n > 1e12 ? fmtDT(n) : (v || L('ऐप के साथ आया', 'bundled with app')); }
function applyDisplay() { var fs = localStorage.getItem('kp_fs') || 'n', hc = localStorage.getItem('kp_hc') === '1', de = document.documentElement; de.setAttribute('data-kpfs', fs); if (hc) de.setAttribute('data-kphc', ''); else de.removeAttribute('data-kphc'); }
function changePasswordModal() {
  if (S.user.demo) return toast(L('डेमो मोड', 'Demo mode')); if (!needOnline()) return;
  modal('<h2>🔑 ' + L('पासवर्ड बदलें', 'Change password') + '</h2><label>' + L('पुराना पासवर्ड', 'Old password') + '</label><input id="cpO" type="password"><label>' + L('नया पासवर्ड (कम से कम 6 अक्षर, अंक सहित)', 'New password (min 6 chars, with a digit)') + '</label><input id="cpN" type="password"><label>' + L('दोबारा लिखें', 'Repeat') + '</label><input id="cpN2" type="password">' +
    '<div class="btns"><button class="btn ghost" id="cpX">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="cpOk">' + 'Submit' + '</button></div>', function (b) {
    $('#cpX', b).onclick = closeModal;
    $('#cpOk', b).onclick = function () {
      var o = $('#cpO', b).value, n = $('#cpN', b).value;
      if (n.length < 6 || !/\d/.test(n)) return toast(L('कम से कम 6 अक्षर और 1 अंक', 'At least 6 characters and 1 digit'));
      if (n !== $('#cpN2', b).value) return toast(L('दोनों पासवर्ड एक जैसे नहीं', 'Passwords do not match'));
      api('changePassword', { oldPw: o, newPw: n }, 30000).then(function (r) {
        if (!r.ok) return toast(r.error === 'wrong' ? L('पुराना पासवर्ड गलत', 'Old password wrong') : L('पासवर्ड बदल नहीं सका', 'Could not change password'));
        return sha256(S.user.uid.toLowerCase() + ':' + n + ':vct-offline').then(function (h) { S.user.offHash = h; S.user.pwNote = false; return kvSet('user', S.user); }).then(function () { closeModal(); toast(L('पासवर्ड बदला ✓ – दूसरे फ़ोन लॉग-आउट हो गए', 'Password changed ✓ – other phones logged out')); });
      }, function () { toast(L('नेटवर्क त्रुटि', 'Network error')); });
    };
  });
}
function downloadBackup() {
  var data = { app: 'VE Course Tracker', version: CFG.APP_VERSION, at: new Date().toISOString(), user: { uid: S.user.uid, name: S.user.name }, profile: S.profile, sections: S.sections, forms: S.forms, checkins: S.checkins, outbox: S.outbox.length };
  saveBlob(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), 'VE_Tracker_backup_' + S.user.uid + '_' + today() + '.json');
}
function restoreModal() {
  if (S.user.demo) return toast(L('डेमो मोड', 'Demo mode')); if (!needOnline()) return;
  confirmBox(L('सर्वर से डेटा वापस लाएँ?', 'Restore data from server?'), '<p class="small">' + L('सर्वर पर रखी आपकी प्रोफ़ाइल, कक्षाएँ, एंट्री और Check-in इस फ़ोन में जोड़ी जाएँगी। फ़ोन में जो अभी sync नहीं हुआ, वह सुरक्षित रहेगा।', 'Your profile, classes, entries and check-ins on the server are added to this phone. Anything not yet synced stays safe.') + '</p>', L('वापस लाएँ', 'Restore'), 'teal').then(function (ok) {
    if (!ok) return;
    api('pull', {}, 90000).then(function (r) {
      if (!r || !r.ok) return toast(L('नहीं हो सका', 'Could not restore'));
      var d = r.data, have = {}, pend = {}; S.forms.forEach(function (f) { have[f.id] = 1; }); S.checkins.forEach(function (c) { have[c.id] = 1; });
      S.outbox.forEach(function (o) { if (o.ref) pend[o.ref.id] = 1; });
      var forms = (d.sessions || []).concat(d.past || []).filter(function (f) { return !pend[f.id]; }).map(function (f) { f.sync = 'synced'; return f; }), chk = (d.checkins || []).filter(function (c) { return !pend[c.id]; }).map(function (c) { c.sync = 'synced'; return c; });
      var secs = (d.sections || []).filter(function (s) { return !S.sections.some(function (x) { return x.id === s.id && x.updated > s.updated; }); });
      return Promise.all([d.profile && !S.profile ? kvSet('profile', d.profile) : null, DB.putMany('sections', secs), DB.putMany('forms', forms), DB.putMany('checkins', chk)]).then(loadState).then(ensureAllCurricula).then(function () {
        toast(L('वापस आया ✓ ', 'Restored ✓ ') + forms.length + L(' एंट्री, ', ' entries, ') + chk.length + ' check-in', 4000); viewSettings();
      });
    }, function () { toast(L('नेटवर्क त्रुटि', 'Network error')); });
  });
}
function resendAll() {
  if (!needOnline()) return;
  confirmBox(L('सारा डेटा दोबारा भेजें?', 'Resend all data?'), '<p class="small">' + L('प्रोफ़ाइल, कक्षाएँ, सभी एंट्री, Check-in और शिकायतें सर्वर पर दोबारा भेजी जाएँगी। सर्वर पर कुछ दोहराया नहीं जाता – वही पंक्तियाँ अपडेट होती हैं।', 'Profile, classes, all entries, check-ins and complaints are sent again. Nothing is duplicated on the server – the same rows are updated.') + '</p>', L('भेजें', 'Send'), 'teal').then(function (ok) {
    if (!ok) return;
    var ch = [saveMasters('profile', [S.profile]), saveMasters('sections', S.sections)];
    S.forms.filter(function (f) { return f.status !== 'draft'; }).forEach(function (f) { if (f.sync !== 'pending' || !S.outbox.some(function (o) { return o.ref && o.ref.id === f.id; })) ch.push(enqueue({ kind: 'record', ref: { store: 'forms', id: f.id } })); });
    S.checkins.forEach(function (c) { if (!S.outbox.some(function (o) { return o.ref && o.ref.id === c.id; })) ch.push(enqueue({ kind: 'record', ref: { store: 'checkins', id: c.id } })); });
    S.forms.filter(function (f) { return f.status === 'void'; }).forEach(function (f) { ch.push(enqueue({ kind: 'record', record: { id: 'void-' + f.id, type: 'void', target: 'session', targetId: f.id, reason: f.voidReason, created: new Date(f.voidedAt || Date.now()).toISOString() } })); });
    Promise.all(ch).then(function () { toast(S.outbox.length + L(' आइटम भेजने के लिए कतार में ✓', ' items queued to send ✓'), 3500); viewSettings(); });
  });
}
function cleanPhotos(manual) {
  var cut = Date.now() - 30 * 864e5, n = 0, ch = [];
  S.checkins.forEach(function (c) { if (c.sync === 'synced' && c.selfie && String(c.selfie).indexOf('data:') === 0 && new Date(c.created).getTime() < cut) { c.selfie = ''; n++; ch.push(DB.put('checkins', c)); } });
  S.forms.forEach(function (f) { if (f.sync === 'synced' && f.shot && String(f.shot).indexOf('data:') === 0 && new Date(f.created).getTime() < cut) { f.shot = ''; n++; ch.push(DB.put('forms', f)); } });
  localStorage.setItem('vct_clean', String(Date.now()));
  return Promise.all(ch).then(function () { if (manual) { toast(n + L(' फ़ोटो हटाई गईं', ' photos removed')); viewSettings(); } });
}
var HELP_TXT = [
  ['📍 Check-in', 'स्कूल पहुँचकर रोज़ एक बार। लोकेशन (GPS) चालू रखें और अपनी सेल्फ़ी लें। लोकेशन न मिले तो फ़ोन की Settings → Location चालू करें और "दोबारा लोकेशन लें" दबाएँ।|Once a day at school. Keep Location on and take a selfie. If location fails, turn on Location and press "Retry location".'],
  ['📝 ' + 'सत्र|Session', '1) कक्षा और तारीख (आज या कल) चुनें। 2) कक्षा हुई? हाँ/नहीं। 3) पीरियड और मिनट। 4) हर पीरियड का LO और प्रकार – हर प्रकार के नीचे नोट बताता है कि घंटे कहाँ जुड़ेंगे। 5) आज जो टॉपिक कराए, टैप करें – सभी टॉपिक टिक और घंटे पूरे होने पर LO अपने-आप पूरा होता है। 6) उपस्थित बालक/बालिका। 7) "उपचारात्मक" चुना हो तो कितने छात्रों को पढ़ाया। ← वापस या रद्द करें से बिना सहेजे लौट सकते हैं।|1) Choose class and date. 2) Held? 3) Periods and minutes. 4) LO and type of each period – the note under the type says where hours go. 5) Tap topics done. 6) Boys/girls present. 7) For "Remedial", how many students. ← Back or Cancel leaves without saving.'],
  ['✓ LO ' + 'सत्यापन|verification', 'LO अपने-आप पूरा होता है जब सभी टॉपिक/गतिविधियाँ टिक हों और घंटे निर्धारित के ' + '{h}' + '% हों; "सत्यापित-पूर्ण" तब जब साथ में प्रायोगिक LO में प्रैक्टिकल घंटे पर्याप्त हों और {t}% टॉपिक/गतिविधियाँ टिक हों। उपचारात्मक घंटे प्रगति में नहीं जुड़ते।|An LO is "verified-complete" when you marked it complete, logged more than {h}% of planned hours, enough practical hours (practical LOs) and ticked {t}% of topics/activities. Remedial hours do not add to progress.'],
  ['📊 ' + 'प्रगति|Progress', 'Pace = पढ़ाए उपयोगी घंटे ÷ (कुल निर्धारित घंटे × बीता सत्र-समय)। 🟢 ≥ {g}% · 🟡 ≥ {a}% · 🔴 कम। अनुमानित समाप्ति = इसी रफ़्तार से पूरा पाठ्यक्रम कब पूरा होगा।|Pace = useful hours ÷ (planned hours × share of term gone). 🟢 ≥ {g}% · 🟡 ≥ {a}% · 🔴 below. Projected finish = when the course ends at this speed.'],
  ['↻ Sync', 'बिना इंटरनेट भी सब कुछ भरा जा सकता है; नेट आते ही अपने-आप sync होगा। ऊपर ↻ पर संख्या बाकी रिकॉर्ड दिखाती है।|Everything works offline; it syncs automatically when the internet is back. The number on ↻ shows pending records.']
];
function helpModal() {
  var vids = (LISTS.help_videos || []).filter(function (x) { return x.active !== false; });
  modal('<h2>📖 ' + L('मदद', 'Help') + '</h2>' + HELP_TXT.map(function (h) { var t = LL(h[1]).replace(/\{h\}/g, RULES.verify_hours_pct).replace(/\{t\}/g, RULES.verify_tick_pct).replace(/\{g\}/g, RULES.pace_green).replace(/\{a\}/g, RULES.pace_amber); return '<p class="small"><b>' + esc(LL(h[0])) + '</b><br>' + esc(t) + '</p>'; }).join('') +
    '<details style="margin:8px 0"><summary class="small"><b>❓ ' + L('हर सवाल की मदद', 'Help for each question') + '</b></summary>' + ['sclass', 'date', 'held', 'reason', 'time', 'mins', 'lotype', 'topics', 'autodone', 'present', 'remedial', 'remarks'].map(function (k) { var q = HELPQ[k]; return q ? '<p class="small"><b>' + esc(LL(q[0])) + '</b> – ' + esc(LL(q[1]).replace(/\{h\}/g, RULES.verify_hours_pct).replace(/\{x\}/g, RULES.verify_practical_pct)) + '</p>' : ''; }).join('') + '</details>' +
    (vids.length ? '<p class="small"><b>▶ ' + L('वीडियो', 'Videos') + '</b><br>' + vids.map(function (v) { return '<a href="' + esc(v.en) + '" target="_blank" rel="noopener">' + esc(v.hi) + '</a>'; }).join('<br>') + '</p>' : '') +
    '<div class="btns"><button class="btn" id="hX">' + L('ठीक है', 'OK') + '</button></div>', function (b) { $('#hX', b).onclick = closeModal; });
}
function whatsNewModal(onlyNew) {
  var ks = Object.keys(WHATS_NEW);
  modal('<h2>🆕 ' + L('नया क्या है', 'What\'s new') + '</h2>' + ks.map(function (k) { return '<p class="small"><b>v' + k + '</b></p><ul class="small">' + WHATS_NEW[k].map(function (x) { return '<li>' + esc(LL(x)) + '</li>'; }).join('') + '</ul>'; }).join('') +
    '<div class="btns"><button class="btn" id="wX">' + L('ठीक है', 'OK') + '</button></div>', function (b) { $('#wX', b).onclick = closeModal; });
  localStorage.setItem('vct_seen_ver', CFG.APP_VERSION);
}

/* ================= reminders ================= */
function checkReminder() {
  if (!window.Notification || Notification.permission !== 'granted' || !S.user || !isSetupDone()) return;
  var hrs = RULES.reminder_hours || 48, last = Number(localStorage.getItem('vct_notified') || 0); if (Date.now() - last < 12 * 3600e3) return;
  var lastEntry = S.forms.filter(function (f) { return f.type === 'session'; }).map(function (f) { return f.submittedAt || 0; }).sort().pop() || 0;
  var oldest = S.outbox.length ? Math.min.apply(null, S.outbox.map(function (o) { return o.seq; })) : Date.now();
  var msg = Date.now() - oldest > hrs * 3600e3 ? L('कुछ डेटा ' + hrs + ' घंटे से sync नहीं हुआ – इंटरनेट चालू करें।', 'Some data has not synced for ' + hrs + ' hours – connect to internet.') :
    Date.now() - lastEntry > hrs * 3600e3 ? L(hrs + ' घंटे से कोई सत्र एंट्री नहीं – आज का सत्र भरें।', 'No session entry for ' + hrs + ' hours – fill today\'s session.') : '';
  if (!msg) return;
  localStorage.setItem('vct_notified', String(Date.now()));
  var opt = { body: msg, icon: 'icons/icon-192.png', tag: 'vct-reminder' };
  if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(function (r) { r.showNotification(L('VE कोर्स ट्रैकर', 'VE Course Tracker'), opt); }).catch(function () { try { new Notification(L('VE कोर्स ट्रैकर', 'VE Course Tracker'), opt); } catch (e) {} });
}
applyDisplay();

/* ================= v2.1: "?" help next to each item (short – what it is, how to fill, how to read) ================= */
var HELPQ = {
  finish: ['सत्र-अंत तक पूरा होगा?|Will it finish by term end?', 'बाकी घंटे = पाठ्यक्रम के कुल घंटे − अब तक के क्रेडिट घंटे। संभव घंटे = सत्र-अंत तक बचे कार्य-दिवस (Admin कैलेंडर) × (साप्ताहिक कक्षाएँ ÷ 6) × पीरियड के मिनट। संभव ≥ बाकी हो तो ✅, नहीं तो 🔴 और कमी के घंटे।|Hours left = total planned hours − credited hours so far. Possible hours = working days left to term end (Admin calendar) × (classes per week ÷ 6) × minutes per period. ✅ if possible ≥ left, else 🔴 with the hours short.'],
  past: ['पिछला रिकॉर्ड|Past record', 'अप्रैल से दिसंबर तक हर कक्षा में क्या पढ़ाया, महीने-वार एक बार भरें। हर महीने उस महीने के आखिरी दिन तक की कुल स्थिति भरें – अगला महीना पिछले से भरा हुआ खुलता है, बस आगे बढ़ाएँ। यह पेज सिर्फ़ तय दिनों तक खुला है; रोज़ का सत्र पहले जैसा भरते रहें।|Fill once, month by month, what was taught in each class from April to December. For each month fill the overall status as on its last day – the next month opens pre-filled, just move it forward. The page is open only for the set days; keep filling daily sessions as usual.'],
  pastdays: ['कक्षाएँ|Classes', 'उस माह इस कक्षा की VE कितने दिन हुई। अधिकतम = उस माह के कार्य-दिवस (Admin)। 0 हो तो कारण चुनें।|On how many days this class had VE that month. Max = that month\'s working days (Admin). If 0, pick a reason.'],
  pastper: ['Period|Periods', 'उस माह कुल कितने VE period पढ़ाए (एक दिन में 1–4)। उपलब्ध घंटे = period × period के मिनट ÷ 60।|Total VE periods taught that month (1–4 per day). Available hours = periods × minutes per period ÷ 60.'],
  pastunits: ['इकाई / LO स्थिति|Unit / LO status', 'पूरा = इकाई के सभी LO पूरे, पूरे थ्योरी व प्रैक्टिकल घंटे गिने जाते हैं। आंशिक = इकाई खुलती है, हर LO के लिए पूरा / आंशिक / शुरू नहीं। आंशिक LO में जो टॉपिक व गतिविधियाँ हुईं उन्हें टैप करें – घंटे उसी हिस्से से गिने जाते हैं। पिछले महीनों में पूरे हुए इकाई / LO / टॉपिक नहीं दिखते (ऊपर की सूची में देखें); बदलना हो तो वही महीना खोलें। रंग: इकाई = नीला, LO = हरा, टॉपिक = पीला। आखिरी भरा महीना ही मौजूदा स्थिति है – किसी महीने में स्थिति कम करने पर घंटे और प्रगति भी घटती है।|Done = every LO of the unit complete, full theory and practical hours. Partial = the unit opens, each LO gets done / partial / not started. In a partial LO tap the topics and activities taught – hours are counted from that share. Units / LOs / topics completed in earlier months are hidden (see the list at the top); to change one, open that month. Colours: unit = blue, LO = green, topic = yellow. The last month filled is the current position – lowering a status in any month lowers the hours and progress too.'],
  checkin: ['Check-in|Check-in', 'स्कूल पहुँचकर रोज़ एक बार "आज का Check-in करें" दबाएँ – सेल्फ़ी लें, लोकेशन अपने-आप आती है। आज का सत्र Check-in के बाद ही भरा जा सकता है।|Once a day at school press "Check in for today" – take a selfie; location is captured automatically. Today\'s session can be filled only after check-in.'],
  home: ['मेरी कक्षाएँ|My classes', 'हर कक्षा (जॉब रोल + कक्षा) का एक कार्ड। "आज का सत्र भरें" दबाएँ। लाल "बाकी" लिंक = कल की एंट्री छूटी है – वहीं से भरें। हरा ✓ = आज भरा जा चुका।|One card per class (job role + class). Press "Fill today\'s session". Red "Pending" link = yesterday\'s entry is missing – fill it from there. Green ✓ = done today.'],
  coursepct: ['पाठ्यक्रम %|Course %', 'इस कक्षा के पूरे पाठ्यक्रम (सभी LO के तय घंटे) में से कितना पढ़ाया गया। सत्यापित LO पूरे गिने जाते हैं, बाकी LO के घंटे अधिकतम {cap}% तक।|How much of this class\'s full curriculum (planned hours of all LOs) is taught. Verified LOs count fully, others up to {cap}% of their hours.'],
  selfie: ['सेल्फ़ी|Selfie', '"कैमरा खोलें" दबाकर अपनी साफ़ सेल्फ़ी लें। फ़ोटो पर तारीख-समय और आपकी ID अपने-आप लिखी जाती है।|Press "Open camera" and take a clear selfie. Date, time and your ID are stamped on it automatically.'],
  location: ['लोकेशन|Location', 'फ़ोन का GPS (Location) चालू रखें। ±200 मीटर से कम सटीकता अच्छी है। न मिले तो खुली जगह जाकर "दोबारा लोकेशन लें" दबाएँ।|Keep GPS (Location) on. Accuracy under ±200 m is good. If it fails, move to an open area and press "Retry location".'],
  sclass: ['कक्षा|Class', 'जिस कक्षा का सत्र भर रहे हैं उसे टैप करें। हर कक्षा = एक जॉब रोल + एक कक्षा (9/10/11/12)।|Tap the class you are filling. Each class = one job role + one grade (9/10/11/12).'],
  date: ['तारीख|Date', 'जिस दिन सत्र सच में लिया गया, वही तारीख चुनें। सिर्फ़ आज या कल की तारीख चल सकती है; कल की एंट्री "देर से" गिनी जाती है। जिस दिन की एंट्री पहले से है, वह तारीख धुंधली दिखती है।|Choose the date on which the session was actually taken. Only today or yesterday; yesterday\'s entry counts as late. Dates already filled are greyed out.'],
  held: ['कक्षा हुई?|Held?', 'VE पीरियड लगा तो "हाँ"। अवकाश, परीक्षा, VT छुट्टी आदि पर "नहीं" चुनें और कारण टैप करें – तब पढ़ाई का हिस्सा नहीं भरना होता।|"Yes" if the VE period took place. For holiday, exam, VT leave etc. choose "No" and tap the reason – no teaching details then.'],
  reason: ['कारण|Reason', 'सत्र न होने का सही कारण टैप करें। "अन्य" चुनने पर कारण लिखें। यह डैशबोर्ड पर "सत्र न होने के कारण" में दिखता है।|Tap the real reason. For "Other" write it. It shows on the dashboard under "Reasons not held".'],
  time: ['पीरियड|Periods', 'आज इस कक्षा के कितने VE पीरियड हुए (1–4)। हर पीरियड का LO और प्रकार नीचे भरें।|How many VE periods of this class were held today (1–4). Fill each period\'s LO and type below.'],
  mins: ['कुल मिनट|Total minutes', 'आज कुल कितने मिनट पढ़ाया। पहले से "पीरियड × कक्षा के सामान्य मिनट" भरा रहता है – असल समय अलग हो तो बदलें। ये मिनट सभी पीरियड में बराबर बाँटे जाते हैं (मिश्रित पीरियड में आधे थ्योरी, आधे प्रैक्टिकल)।|Total minutes taught today. Pre-filled as periods × the class\'s usual minutes – change it if the real time differs. Minutes are shared equally across the periods (a mix period splits them between theory and practical).'],
  mpp: ['Period के मिनट|Minutes per period', 'टाइम-टेबल में एक VE पीरियड सामान्यतः कितने मिनट का है (डिफ़ॉल्ट 45)। रोज़ के सत्र में कुल मिनट इसी से पहले से भरे आते हैं।|Usual length of one VE period in the timetable (default 45). Daily total minutes are pre-filled from it.'],
  lotype: ['LO और पीरियड प्रकार|LO and period type', 'हर पीरियड का LO अपने-आप भरा आता है (जारी या अगला LO); ज़रूरत हो तो "बदलें"। प्रकार: थ्योरी = पूरा पीरियड थ्योरी में, प्रैक्टिकल = पूरा प्रैक्टिकल में, मिश्रित = आधा थ्योरी, आधा प्रैक्टिकल, उपचारात्मक = कमज़ोर छात्रों को दोबारा पढ़ाया (प्रगति में नहीं जुड़ता)।|Each period\'s LO comes pre-filled (ongoing or next LO); "Change" if needed. Type: theory = whole period theory, practical = whole period practical, mix = half theory, half practical, remedial = re-teaching weak students (does not add to progress).'],
  topics: ['आज क्या कराया|What was done', 'आज जो थ्योरी टॉपिक और प्रैक्टिकल गतिविधियाँ कराईं, उन्हें टैप करें (हर LO पर कम से कम 1)। सभी टॉपिक-गतिविधियाँ टिक होने और घंटे पूरे होने पर LO अपने-आप पूरा होता है।|Tap the theory topics and practical activities done today (at least 1 per LO). When all are ticked and hours are met, the LO completes by itself.'],
  autodone: ['LO अपने-आप पूरा|LO completes by itself', 'अब "LO पूरा" बटन नहीं है। LO तब पूरा होता है जब उसके सभी थ्योरी टॉपिक और प्रैक्टिकल गतिविधियाँ कम से कम एक बार टिक हों और दर्ज घंटे तय घंटों के {h}% या अधिक हों। फिर प्रैक्टिकल घंटे भी {x}% हों तो "सत्यापित"।|There is no "LO complete" button. An LO completes when all its theory topics and practical activities are ticked at least once and logged hours reach {h}% of planned. With practical hours ≥ {x}% too, it is "verified".'],
  present: ['उपस्थिति|Attendance', 'आज VE पीरियड में मौजूद बालक और बालिका की संख्या। पहले से सब उपस्थित भरा रहता है – अनुपस्थित हों तो − दबाएँ। संख्या VE नामांकन से ज़्यादा नहीं हो सकती।|Boys and girls present in today\'s VE period. All present is pre-filled – press − for absentees. Cannot exceed VE enrolment.'],
  remedial: ['उपचारात्मक छात्र|Remedial students', 'उपचारात्मक पीरियड में कितने छात्रों को दोबारा पढ़ाया – 1 से उपस्थित संख्या तक।|How many students were re-taught in the remedial period – 1 up to the number present.'],
  remarks: ['टिप्पणी|Remarks', 'कोई ख़ास बात हो तो लिखें (वैकल्पिक), जैसे लैब की समस्या या अतिथि वक्ता।|Anything special (optional), e.g. a lab problem or a guest speaker.'],
  me: ['आप|You', 'अपना पूरा नाम और 10 अंकों का मोबाइल (6–9 से शुरू)।|Your full name and 10-digit mobile (starting 6–9).'],
  vtp: ['VTP|VTP', 'आपकी प्रशिक्षण प्रदाता संस्था (जिसके माध्यम से आप VT हैं)। डैशबोर्ड VTP-वार इसी से बनता है।|Your training provider. The dashboard groups VTs by this.'],
  school: ['विद्यालय|School', 'UDISE कोड के 2–3 अंक लिखकर सूची से चुनें, या ज़िला चुनकर नाम से छाँटें। ब्लॉक सूची में न हो तो चुनें।|Type 2–3 digits of the UDISE code and pick, or choose the district and filter by name. Pick the block if missing.'],
  classes: ['मेरी कक्षाएँ|My classes', 'हर जॉब रोल + कक्षा एक बार जोड़ें। एक ही कक्षा के दो सेक्शन हों तो एक ही कक्षा जोड़ें और नामांकन जोड़कर भरें।|Add each job role + class once. If a class has two sections, add it once with the combined enrolment.'],
  sector: ['सेक्टर|Sector', 'सूची से सेक्टर चुनें, फिर उसका जॉब रोल और कक्षा टैप करें।|Pick the sector from the list, then tap its job role and class.'],
  ppw: ['साप्ताहिक कक्षाएँ|Classes per week', 'टाइम-टेबल के अनुसार सामान्यतः हर सप्ताह इस कक्षा के कितने VE पीरियड चलते हैं। "इस सप्ताह तय घंटे" = यह संख्या × Period के मिनट।|How many VE periods of this class usually run each week as per the timetable. "Planned this week" = this number × minutes per period.'],
  enrol: ['VE नामांकन|VE enrolment', 'इस कक्षा में इस जॉब रोल के कुल बालक और बालिका। बदलने पर "कक्षा बदलें" से ठीक करें।|Total boys and girls of this job role in this class. Update via "Edit class" when it changes.'],
  term: ['सत्र तिथियाँ|Term dates', 'Pace राज्य की सत्र तिथियों से निकलता है (Admin)। सिर्फ़ तभी बदलें जब इस कक्षा का सत्र सच में अलग हो, कारण लिखकर।|Pace uses the state term dates (Admin). Change only if this class\'s term really differs, with a reason.'],
  entries: ['मेरी एंट्री|My entries', 'सभी भेजी गई एंट्री। "बाकी" = अभी sync नहीं हुई (नेट आते ही होगी), "Synced" = सर्वर पर पहुँची। गलती हो तो एंट्री खोलें → Void (कारण सहित) → दोबारा भरें।|All entries. "Pending" = not yet synced (it will sync when online), "Synced" = on the server. If wrong: open → Void (with reason) → fill again.'],
  compliance: ['Check-in अनुपालन|Check-in compliance', 'Check-in वाले दिन ÷ अपेक्षित कार्य-दिवस। कार्य-दिवस हर महीने के लिए Admin तय करते हैं; चालू महीने में अब तक के दिनों के अनुपात में गिने जाते हैं (जैसे 22 कार्य-दिवस, 4 दिसंबर → लगभग 3)। स्ट्रीक = लगातार कितने दिन Check-in।|Days with check-in ÷ expected working days. Admin sets working days per month; the current month counts pro-rata (e.g. 22 working days, 4 Dec → about 3). Streak = consecutive days checked in.'],
  coverage: ['कवरेज|Coverage', 'पूरे पाठ्यक्रम का कितना हिस्सा पूरा। सत्यापित LO = पूरे घंटे, बाकी = पढ़ाए घंटे (अधिकतम {cap}%)।|Share of the full curriculum done. Verified LO = full hours, others = hours taught (max {cap}%).'],
  pace: ['Pace|Pace', 'Pace = पढ़ाए उपयोगी घंटे ÷ (कुल तय घंटे × बीता सत्र-समय)। 🟢 ≥ {g}% समय पर, 🟡 ≥ {a}% थोड़ा पीछे, 🔴 बहुत पीछे।|Pace = useful hours ÷ (total planned × share of term gone). 🟢 ≥ {g}% on track, 🟡 ≥ {a}% slightly behind, 🔴 far behind.'],
  eta: ['अनुमानित समाप्ति|Projected finish', 'इसी रफ़्तार से पूरा पाठ्यक्रम किस तारीख तक होगा। 5 सत्र के बाद दिखता है। लाल = सत्र-अंत के बाद – पीरियड बढ़ाने की ज़रूरत।|The date the course ends at the current speed. Shows after 5 sessions. Red = after term end – more periods needed.'],
  week: ['इस सप्ताह|This week', 'इस सप्ताह (सोम से) पढ़ाए घंटे बनाम तय घंटे (पीरियड/सप्ताह × मिनट)।|Hours taught this week (from Monday) vs planned (periods/week × minutes).'],
  thpr: ['थ्योरी · प्रैक्टिकल|Theory · practical', 'पढ़ाए घंटे / पाठ्यक्रम में तय घंटे – थ्योरी और प्रैक्टिकल अलग। हर LO की तय सीमा तक ही गिने जाते हैं।|Hours taught / planned – theory and practical separately, each LO counted up to its plan.'],
  prshare: ['प्रैक्टिकल हिस्सा|Practical share', 'पढ़ाए घंटों में प्रैक्टिकल का %, कोष्ठक में पाठ्यक्रम का %। "कम" = {pw}% (या पाठ्यक्रम से) कम – प्रैक्टिकल पीरियड बढ़ाएँ।|Practical % of hours taught; curriculum % in brackets. "Low" = below {pw}% (or the curriculum) – add practical periods.'],
  attendance: ['उपस्थिति व उपचारात्मक|Attendance & remedial', 'औसत उपस्थिति = कुल उपस्थित ÷ कुल नामांकित (हुए सत्रों में)। लाल पट्टी = {att}% से कम वाला दिन। उपचारात्मक छात्र-बार = हर उपचारात्मक सत्र में भरी संख्या का जोड़।|Average attendance = total present ÷ total enrolled in held sessions. Red bar = day below {att}%. Remedial student-times = sum of the numbers entered in each remedial session.'],
  notheld: ['सत्र नहीं हुए|Not held', 'जिन दिनों "कक्षा नहीं हुई" चुना, उनके कारण और गिनती।|Days marked "not held", by reason.'],
  pending: ['सत्यापन बाकी|Pending verification', 'जो LO अपने-आप पूरे हो चुके पर सत्यापन की कोई शर्त अधूरी है (जैसे प्रैक्टिकल घंटे कम)। लाल लाइन में कमी लिखी है।|LOs completed automatically but missing a verification condition (e.g. low practical hours). The red line says what is missing.'],
  units: ['इकाई-वार|By unit', 'इकाई पर टैप करें – उसके सभी LO उनकी स्थिति और घंटों के साथ खुलेंगे। ✓ सत्यापित · ◉ पूर्ण-असत्यापित · ◑ जारी · ◔ शुरू · ○ शुरू नहीं।|Tap a unit to see its LOs with status and hours. ✓ verified · ◉ complete-unverified · ◑ going · ◔ started · ○ not started.'],
  monthly: ['रिपोर्ट|Report', 'साप्ताहिक, मासिक या वार्षिक (शैक्षणिक वर्ष अप्रैल–मार्च) चुनें। हर कक्षा: पिछला रिकॉर्ड (माह / वर्ष रिपोर्ट में), ऐप की एंट्री (सत्र, घंटे, उपस्थिति, उपचारात्मक, पूरे LO) और अवधि के अंत तक की स्थिति (कवरेज, LO व इकाई, थ्योरी / प्रैक्टिकल घंटे)। WhatsApp या PDF।|Pick weekly, monthly or yearly (academic year April–March). Per class: past record (in month / year reports), app entries (sessions, hours, attendance, remedial, LOs completed) and status at period end (coverage, LOs and units, theory / practical hours). WhatsApp or PDF.'],
  daily: ['दैनिक सारांश|Daily summary', 'किसी दिन का Check-in और सभी कक्षाओं की एंट्री – WhatsApp या PDF।|Check-in and all classes\' entries of a day – WhatsApp or PDF.'],
  reminder: ['अनुस्मारक|Reminder', 'चालू करने पर, तय घंटों तक एंट्री न हो या डेटा sync न हो तो फ़ोन पर सूचना आती है।|When on, the phone notifies you if there is no entry or unsynced data for the set hours.'],
  sync: ['डेटा सिंक|Data sync', 'बिना इंटरनेट सब भरा जा सकता है; नेट आते ही अपने-आप सर्वर पर जाता है। बाकी संख्या 0 होनी चाहिए।|Everything works offline and goes to the server when online. Pending should become 0.'],
  backup: ['बैकअप / वापस लाना|Backup / restore', 'बैकअप = फ़ोन का सारा डेटा एक फ़ाइल में। वापस लाना = नया फ़ोन या ऐप साफ़ होने पर सर्वर से अपना डेटा।|Backup = all phone data in one file. Restore = bring your data from the server to a new or reset phone.'],
  photos: ['फ़ोन की जगह|Phone storage', '30 दिन से पुरानी और sync हो चुकी फ़ोटो फ़ोन से हटती हैं; सर्वर पर सुरक्षित रहती हैं।|Synced photos older than 30 days are removed from the phone; they stay on the server.'],
  about: ['ऐप के बारे में|About', 'संस्करण, पाठ्यक्रम व नियम संस्करण। "नियम व पाठ्यक्रम अभी लाएँ" = Admin के नए बदलाव तुरंत लें। "दोबारा भेजें" = सर्वर पर कुछ छूटा लगे तो।|Version, curriculum and rules versions. "Fetch now" = take Admin\'s latest changes now. "Resend" = if something seems missing on the server.'],
  tickets: ['शिकायत / सुझाव|Complaint / Suggestions', 'समस्या या सुझाव भेजें। सुझाव को छोड़कर बाकी में स्क्रीनशॉट/फ़ोटो ज़रूरी है। जवाब इसी पेज पर आता है; हल हो जाए तो "बंद करें"।|Send a problem or suggestion. A screenshot/photo is required except for a suggestion. The reply comes here; press "close" when solved.']
};
function qh(key) { return '<button type="button" class="qh" data-qh="' + key + '" aria-label="?">?</button>'; }
function showQ(key) {
  var h = HELPQ[key]; if (!h) return;
  var t = LL(h[1]).replace(/\{h\}/g, RULES.verify_hours_pct).replace(/\{x\}/g, RULES.verify_practical_pct).replace(/\{cap\}/g, RULES.credit_cap_pct).replace(/\{g\}/g, RULES.pace_green).replace(/\{a\}/g, RULES.pace_amber).replace(/\{pw\}/g, RULES.practical_share_warn).replace(/\{att\}/g, RULES.attendance_warn_pct);
  var pop = $('#qpop'); if (!pop) { pop = document.createElement('div'); pop.id = 'qpop'; document.body.appendChild(pop); }
  pop.innerHTML = '<div class="qbox"><b>❓ ' + esc(LL(h[0])) + '</b><p>' + esc(t) + '</p><button type="button" class="btn sm" id="qOk">' + L('समझ गया', 'Got it') + '</button></div>';
  pop.className = 'on'; pop.onclick = function (e) { if (e.target === pop || e.target.id === 'qOk') pop.className = ''; };
}
document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-qh]'); if (!b) return; e.preventDefault(); e.stopPropagation(); showQ(b.dataset.qh); }, true);

/* ================= v2.7 REPORT: week / month / academic year – app entries + past record ================= */
function acadStart(d) { var y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7)); return (m >= 4 ? y : y - 1) + '-04-01'; }
function weekStart(d) { var x = new Date(d + 'T00:00:00'), k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return isoDate(x); }
function repRange(kind, key) {
  var from, to, title;
  if (kind === 'w') { from = key; to = addDays(key, 6); title = L('साप्ताहिक रिपोर्ट – ', 'Weekly report – ') + fmtDate(from).slice(0, 5) + ' – ' + fmtDate(to); }
  else if (kind === 'm') { from = key + '-01'; to = addDays(addDays(from, 32).slice(0, 8) + '01', -1); title = L('मासिक रिपोर्ट – ', 'Monthly report – ') + monthName(key); }
  else { from = key; to = (Number(key.slice(0, 4)) + 1) + '-03-31'; title = L('वार्षिक रिपोर्ट (शैक्षणिक वर्ष) – ', 'Yearly report (academic year) – ') + key.slice(0, 4) + '–' + String(Number(key.slice(0, 4)) + 1).slice(2); }
  return { kind: kind, key: key, from: from, to: to, end: to > today() ? today() : to, title: title };
}
function unitCounts(eng) { var c = { v: 0, c: 0, g: 0, n: 0 }; kpUnits(eng).forEach(function (u) { var n = u.ids.length, st = u.st; if (st.v === n) c.v++; else if (st.v + st.c === n) c.c++; else if (st.n === n) c.n++; else c.g++; }); return c; }
function repData(kind, key) {
  var Rg = repRange(kind, key), from = Rg.from, to = Rg.end, sd = setupDate(), fm = from.slice(0, 7), tm = to.slice(0, 7);
  var ck = to >= sd ? vctCheckinStats(S.checkins, from < sd ? sd : from, to, RULES) : null, rows = [], pastNote = false;
  mySections().forEach(function (s) {
    if (!S.cur[s.jr]) return;
    var los = losOf(s), all = sessionsOf(s), list = all.filter(function (f) { return f.date >= from && f.date <= to; }), held = list.filter(function (f) { return f.held; });
    var th = 0, pr = 0, rv = 0, pres = 0, poss = 0, rem = 0, done = 0, rs = {};
    held.forEach(function (f) { var tt = kpSessionTotals(f); th += tt.th; pr += tt.pr; rv += tt.rev; pres += num(f.present); poss += num(f.enrolled); rem += num(f.remN); done += Object.keys(f.done || {}).length; });
    list.filter(function (f) { return !f.held; }).forEach(function (f) { rs[f.reason] = (rs[f.reason] || 0) + 1; });
    // past record months inside the period (month / year reports only – it has no weekly detail)
    var pm = vctPastMonths(s, los, pastOf(s)), P = { months: 0, days: 0, periods: 0, loH: 0, done: 0, not: 0 };
    if (kind === 'w') { if (pm.some(function (m) { return m.month >= fm && m.month <= tm; }) || (fm >= String(RULES.past_from || '2026-04') && fm <= String(RULES.past_to || '2026-12'))) pastNote = true; }
    else pm.forEach(function (m, i) {
      if (m.month < fm || m.month > tm) return;
      var prev = i ? pm[i - 1].lo : {}; P.months++; P.days += m.days; P.periods += m.periods; P.loH += m.loH; if (!m.days) P.not++;
      Object.keys(m.lo).forEach(function (id) { if (m.lo[id].s === 'd' && (prev[id] || {}).s !== 'd') P.done++; });
    });
    // status at the end of the period (past months up to then + app entries up to then)
    var upto = all.filter(function (f) { return f.date <= to; }), pastUpto = pastOf(s).filter(function (r) { return r.month <= tm; });
    var x = vctSectionStats(s, los, upto, RULES, to, pastUpto);
    rows.push({ s: s, held: held.length, not: list.length - held.length, th: r1(th), pr: r1(pr), rv: r1(rv), att: poss ? pct(pres, poss) : null, rem: rem, done: done, reasons: rs, P: P, x: x, units: unitCounts(x.eng) });
  });
  return { R: Rg, ck: ck, rows: rows, pastNote: pastNote };
}
function repText(D) {
  var out = ['*' + D.R.title + '*', vtLine()];
  if (D.ck) out.push('📍 Check-in: ' + D.ck.days + '/' + D.ck.work + L(' कार्य-दिवस (', ' working days (') + D.ck.pct + '%)');
  if (D.pastNote) out.push('ℹ ' + L('इस सप्ताह का अलग डेटा नहीं – पिछला रिकॉर्ड महीने-वार है; माह रिपोर्ट देखें।', 'No separate data for this week – the past record is month-wise; see the month report.'));
  D.rows.forEach(function (r) {
    var x = r.x, c = x.cnt, rk = Object.keys(r.reasons);
    out.push('', '*' + secLabel(r.s) + '*');
    if (r.P.months) out.push('📜 ' + L('पिछला रिकॉर्ड: ', 'Past record: ') + r.P.months + L(' माह, ', ' month(s), ') + r.P.days + L(' दिन, ', ' days, ') + r.P.periods + L(' period, LO घंटे जुड़े ', ' periods, LO hours added ') + r1(r.P.loH) + L(', LO पूरे ', ', LOs completed ') + r.P.done + (r.P.not ? L(', VE नहीं हुई: ', ', no VE: ') + r.P.not + L(' माह', ' month(s)') : ''));
    if (r.held + r.not) out.push('📱 ' + L('ऐप से: सत्र ', 'From app: sessions ') + r.held + L(' हुए, ', ' held, ') + r.not + L(' नहीं', ' not') + (rk.length ? ' (' + rk.map(function (k) { return LL((NOT_HELD.filter(function (z) { return z[0] === k; })[0] || [k, k + '|' + k])[1]) + ' ' + r.reasons[k]; }).join(', ') + ')' : '') +
      ' · ' + L('घंटे थ्यो. ', 'hours th ') + r.th + L(' / प्रै. ', ' / pr ') + r.pr + L(' / उप. ', ' / rem ') + r.rv + (r.att !== null ? ' · ' + L('उपस्थिति ', 'attendance ') + r.att + '%' : '') + (r.rem ? ' · ' + L('उपचारात्मक छात्र ', 'remedial students ') + r.rem : '') + ' · ' + L('LO पूरे ', 'LOs completed ') + r.done);
    out.push('📊 ' + L('अवधि के अंत तक: कवरेज ', 'At period end: coverage ') + x.cov + '% · LO ✓' + c.v + ' ◉' + c.c + ' ◑' + (c.g + c.s) + ' ○' + c.n + ' / ' + x.loTotal +
      ' · ' + L('इकाई ', 'units ') + '✓' + r.units.v + ' ◉' + r.units.c + ' ◑' + r.units.g + ' ○' + r.units.n +
      ' · ' + L('थ्योरी ', 'theory ') + x.thU + '/' + x.thP + L(' घं., प्रैक्टिकल ', ' h, practical ') + x.prU + '/' + x.prP + L(' घं.', ' h'));
    if (D.R.kind === 'y' && x.finish) out.push((x.finish.ok ? '✅ ' : '🔴 ') + L('सत्र-अंत (' + fmtDate(x.finish.end) + ') तक ', 'By term end (' + fmtDate(x.finish.end) + '): ') + (x.finish.ok ? L('पूरा होगा', 'will finish') : L('पूरा नहीं होगा – कमी ', 'won\'t finish – short ') + x.finish.short + L(' घं.', ' h')));
  });
  return out.join('\n');
}
function repPdf(D) {
  var doc = PdfDoc(D.R.title); pdfHeader(doc, D.R.title);
  if (D.ck) doc.p('📍 Check-in: ' + D.ck.days + ' / ' + D.ck.work + L(' कार्य-दिवस (', ' working days (') + D.ck.pct + '%)');
  if (D.pastNote) doc.small(L('इस सप्ताह का अलग डेटा नहीं – पिछला रिकॉर्ड महीने-वार है; माह रिपोर्ट देखें।', 'No separate data for this week – the past record is month-wise; see the month report.'));
  if (D.R.kind !== 'w' && D.rows.some(function (r) { return r.P.months; })) {
    doc.p(L('पिछला रिकॉर्ड (अप्रैल–दिसंबर) – इस अवधि में', 'Past record (April–December) – in this period'));
    doc.table([L('कक्षा', 'Class'), L('माह', 'Months'), L('दिन', 'Days'), 'Period', L('LO घं. जुड़े', 'LO h added'), L('LO पूरे', 'LOs done'), L('VE नहीं (माह)', 'No VE (months)')],
      D.rows.map(function (r) { return [L('कक्षा ', 'Class ') + r.s.cls + ' ' + r.s.jrName, r.P.months, r.P.days, r.P.periods, r1(r.P.loH), r.P.done, r.P.not]; }), [0.3, 0.1, 0.1, 0.1, 0.14, 0.12, 0.14]);
  }
  doc.p(L('ऐप की एंट्री – इस अवधि में', 'App entries – in this period'));
  doc.table([L('कक्षा', 'Class'), L('सत्र हुए', 'Held'), L('नहीं', 'Not'), L('थ्यो. घं.', 'Th h'), L('प्रै. घं.', 'Pr h'), L('उप. घं.', 'Rem h'), L('उपस्थिति', 'Att.'), L('उप. छात्र', 'Rem st.'), L('LO पूरे', 'LOs done')],
    D.rows.map(function (r) { return [L('कक्षा ', 'Class ') + r.s.cls + ' ' + r.s.jrName, r.held, r.not, r.th, r.pr, r.rv, r.att === null ? '—' : r.att + '%', r.rem, r.done]; }), [0.28, 0.08, 0.07, 0.08, 0.08, 0.08, 0.11, 0.1, 0.12]);
  doc.p(L('अवधि के अंत तक स्थिति', 'Status at period end'));
  doc.table([L('कक्षा', 'Class'), L('कवरेज', 'Cov.'), L('LO सत्या./पूर्ण/जारी/नहीं', 'LO ver./done/going/not'), L('इकाई सत्या./पूर्ण/जारी/नहीं', 'Units ver./done/going/not'), L('थ्योरी घं.', 'Theory h'), L('प्रैक्टिकल घं.', 'Practical h')].concat(D.R.kind === 'y' ? [L('सत्र-अंत तक', 'Term end')] : []),
    D.rows.map(function (r) { var x = r.x, c = x.cnt; return [L('कक्षा ', 'Class ') + r.s.cls + ' ' + r.s.jrName, x.cov + '%', c.v + '/' + c.c + '/' + (c.g + c.s) + '/' + c.n, r.units.v + '/' + r.units.c + '/' + r.units.g + '/' + r.units.n, x.thU + '/' + x.thP, x.prU + '/' + x.prP].concat(D.R.kind === 'y' ? [x.finish ? (x.finish.ok ? '✅' : '🔴 −' + x.finish.short + 'h') : '—'] : []); }),
    D.R.kind === 'y' ? [0.26, 0.08, 0.15, 0.15, 0.12, 0.12, 0.12] : [0.3, 0.1, 0.16, 0.16, 0.14, 0.14]);
  doc.save('VE_Report_' + D.R.kind + '_' + D.R.key + '.pdf');
}
function reportModal() {
  var t = today(), kind = 'm', opts = {
    w: function () { var o = [], w = weekStart(t); for (var i = 0; i < 8; i++) { o.push([w, fmtDate(w).slice(0, 5) + ' – ' + fmtDate(addDays(w, 6)).slice(0, 5)]); w = addDays(w, -7); } return o; },
    m: function () { var o = [], a = acadStart(t), m = t.slice(0, 7), y = Number(a.slice(0, 4)); for (var k = 0; k < 24; k++) { var d = new Date(y, 3 + k, 1), ym = d.getFullYear() + '-' + pad(d.getMonth() + 1); if (ym > m) break; o.unshift([ym, monthName(ym)]); } return o; },
    y: function () { var a = acadStart(t); return [[a, a.slice(0, 4) + '–' + String(Number(a.slice(0, 4)) + 1).slice(2)], [(Number(a.slice(0, 4)) - 1) + '-04-01', (Number(a.slice(0, 4)) - 1) + '–' + a.slice(2, 4)]]; }
  }, key = opts.m()[0][0];
  modal('<h2>🗓 ' + L('रिपोर्ट', 'Report') + ' ' + qh('monthly') + '</h2>' + chipRow('rk', [['w', L('साप्ताहिक', 'Weekly')], ['m', L('मासिक', 'Monthly')], ['y', L('वार्षिक (शैक्षणिक वर्ष)', 'Yearly (academic year)')]], kind) +
    '<div id="rpKeys" style="margin-top:6px"></div><div id="rpBox"></div>' +
    '<div class="share-row"><button class="btn ghost" id="mWa">💬 WhatsApp</button><button class="btn ghost" id="mPdf">📄 PDF ' + L('डाउनलोड', 'download') + '</button></div><div class="btns"><button class="btn" id="mX">' + L('बंद करें', 'Close') + '</button></div>', function (b) {
    function keys() { var o = opts[kind](); if (!o.some(function (x) { return x[0] === key; })) key = o[0][0]; $('#rpKeys', b).innerHTML = '<select id="rpSel">' + o.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === key ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>'; $('#rpSel', b).onchange = function () { key = this.value; draw(); }; }
    function draw() { $('#rpBox', b).innerHTML = '<pre class="small" style="white-space:pre-wrap;background:var(--pearl);padding:8px;border-radius:8px;max-height:46vh;overflow:auto">' + esc(repText(repData(kind, key)).replace(/\*/g, '')) + '</pre>'; }
    bindChipRow(b, 'rk', function (v) { kind = v; key = ''; keys(); draw(); }); keys(); draw();
    $('#mWa', b).onclick = function () { shareWA(repText(repData(kind, key))); };
    $('#mPdf', b).onclick = function () { repPdf(repData(kind, key)); };
    $('#mX', b).onclick = closeModal;
  });
}

/* ================= v2.7 MY ENTRIES: past-record months ================= */
function pastEntriesHtml() {
  var rows = []; mySections().forEach(function (s) { pastOf(s).forEach(function (r) { rows.push({ s: s, r: r }); }); });
  if (!rows.length) return '';
  rows.sort(function (a, b) { return a.s.id === b.s.id ? (a.r.month < b.r.month ? 1 : -1) : (secLabel(a.s) < secLabel(b.s) ? -1 : 1); });
  return '<h2 style="margin-top:16px">📜 ' + L('पिछला रिकॉर्ड (अप्रैल–दिसंबर)', 'Past record (April–December)') + '</h2><div class="card">' + rows.map(function (o) {
    var r = o.r, lo = r.lo || {}, d = 0, p = 0; Object.keys(lo).forEach(function (k) { if (lo[k].s === 'd') d++; else if (lo[k].s === 'p') p++; });
    var held = r.status === 'stale';
    return '<div class="ent" data-pid="' + esc(r.id) + '"><div class="d">' + esc(LL(PAST_MON[Number(r.month.slice(5, 7)) - 1]).slice(0, LANG === 'hi' ? 6 : 3)) + '<small>' + r.month.slice(0, 4) + '</small></div><div class="b"><b class="small">' + esc(secLabel(o.s)) + '</b>' +
      '<div class="tiny muted">' + (r.days ? r.days + L(' दिन · ', ' days · ') + (r.periods || r.days) + ' period · ' : L('VE नहीं हुई · ', 'no VE · ')) + L('LO पूरे ', 'LOs done ') + d + L(', आंशिक ', ', partial ') + p + ' · +' + r1(num(r.loH)) + L(' घं.', ' h') + (r.warn ? ' · ⚠ ' + L('घंटे', 'hours') : '') + '</div></div>' +
      '<span class="badge ' + (held ? 'void' : r.sync === 'synced' ? 'synced' : 'pending') + '">' + (held ? '⚠ ' + L('दोबारा भरें', 'Update') : r.sync === 'synced' ? 'Synced' : L('बाकी', 'Pending')) + '</span></div>';
  }).join('') + '</div>';
}
function pastDetail(id) {
  var r = S.forms.filter(function (x) { return x.id === id; })[0]; if (!r) return;
  var sec = findSec(r.secId), los = sec ? losOf(sec) : [], byId = {}; los.forEach(function (l) { byId[l.id] = l; });
  var units = pUnits(los), lo = r.lo || {}, stTxt = { d: '✓ ' + L('पूरा', 'Done'), p: '◑ ' + L('आंशिक', 'Partial'), n: '○ ' + L('शुरू नहीं', 'Not started') };
  var body = units.map(function (u) {
    var ls = u.los.filter(function (l) { return lo[l.id] && lo[l.id].s && lo[l.id].s !== 'n'; }); if (!ls.length) return '';
    return '<div class="past-unit" style="padding:8px"><b class="small">' + esc(u.p + '-' + u.u + ' ' + u.name) + '</b>' + ls.map(function (l) {
      var x = lo[l.id], h = vctPastHours(l, x), tp = x.s === 'p' ? (l.tt || []).filter(function (t, i) { return (x.tt || []).indexOf(i) >= 0; }).map(function (t) { return '📖 ' + t; }).concat((l.pa || []).filter(function (t, i) { return (x.pa || []).indexOf(i) >= 0; }).map(function (t) { return '🛠 ' + t; })) : [];
      return '<div class="past-lo" style="padding:6px 8px"><div class="small"><b>' + esc(l.p + '-' + l.u + '.' + l.n) + '</b> ' + esc(LANG === 'hi' && l.h ? l.h : l.s) + '</div><div class="tiny">' + stTxt[x.s] + ' · ' + L('थ्यो. ', 'th ') + r1(h.th) + L(' + प्रै. ', ' + pr ') + r1(h.pr) + L(' घं.', ' h') +
        (x.s === 'p' && x.tp !== undefined ? ' · ' + L('थ्योरी ', 'theory ') + x.tp + '%' : '') + (x.s === 'p' && x.pp !== undefined ? ' · ' + L('प्रैक्टिकल ', 'practical ') + x.pp + '%' : '') + '</div>' + (tp.length ? '<div class="tiny muted">' + tp.map(esc).join(' · ') + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }).join('');
  var canEdit = pastOpen();
  modal('<h2>📜 ' + esc(monName(r.month)) + '</h2><p class="small muted">' + esc(sec ? secLabel(sec) : r.jrName) + ' · ' + L('जमा: ', 'Submitted: ') + fmtDT(r.created) + '</p>' +
    (r.status === 'stale' ? '<div class="alert err">⚠ ' + L('पिछले महीने में बदलाव – यह महीना दोबारा भरना है।', 'An earlier month changed – this month must be submitted again.') + '</div>' : '') +
    '<p class="small">' + (r.days ? L('VE कक्षाएँ: ', 'VE classes: ') + r.days + L(' दिन · ', ' days · ') + (r.periods || r.days) + ' period' : L('VE नहीं हुई – ', 'No VE – ') + esc(r.reason === 'Other' ? r.reasonOther : LL((NOT_HELD.filter(function (z) { return z[0] === r.reason; })[0] || [r.reason, r.reason + '|' + r.reason])[1]))) +
    ' · ' + L('इस माह जोड़े गए LO घंटे: ', 'LO hours added this month: ') + r1(num(r.loH)) + (r.cap !== undefined ? ' / ' + L('उपलब्ध ', 'available ') + r.cap : '') + '</p>' +
    (body || '<p class="small muted">' + L('कोई LO शुरू नहीं', 'No LO started') + '</p>') +
    '<div class="btns">' + (canEdit && sec ? '<button class="btn ghost" id="pdEdit">✎ ' + L('बदलें', 'Change') + '</button>' : '') + '<button class="btn" id="pdX">' + L('बंद करें', 'Close') + '</button></div>', function (b) {
    $('#pdX', b).onclick = closeModal;
    var e = $('#pdEdit', b); if (e) e.onclick = function () { closeModal(); S._pastSec = r.secId; S._pastMon = r.month; route('#past'); };
  });
}
