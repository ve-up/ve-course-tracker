/* VE Course Tracker – Dashboard pages v2.0: summary, class & LO status, ranking & pending, VT compliance, attendance & remedial,
 * weekly trend, data quality, school / VT profile, comments */
'use strict';
function reasonTxt(code) { return listLabel('not_held_reasons', code.split(':')[0]) + (code.indexOf(':') > 0 ? code.slice(code.indexOf(':')) : ''); }

/* ================= 1. SUMMARY ================= */
PAGE_FN.summary = function (c) {
  var S = SEC(), a = agg(S), V = VTS(), schools = {}; S.forEach(function (s) { schools[s.udise] = 1; });
  var ck = V.length ? Math.round(sum(V, function (v) { return v.ckPct; }) / V.length) : 0, openC = sum(V, function (v) { return v.openComments; }), overC = sum(V, function (v) { return v.overdueComments; });
  c.innerHTML = '<div class="kpis">' +
    kpi(a.n, L('VE कक्षाएँ', 'VE classes'), Object.keys(schools).length + L(' स्कूल · ', ' schools · ') + V.length + ' VT') +
    kpi(a.enrolled, L('VE नामांकन', 'VE enrolment'), L('बालिका ', 'girls ') + a.girls + ' (' + Math.round(pct(a.girls, a.enrolled)) + '%)', 'purple') +
    kpi(a.cov + '%', L('पाठ्यक्रम कवरेज', 'Course coverage'), L('सत्र-समय बीता ', 'term gone ') + a.el + '%', 'teal', 'coverage', a.cov, a.el) +
    kpi(a.pace === null ? '—' : a.pace + '%', 'Pace', statusPill(a.status), a.status === 'ok' ? 'teal' : a.status === 'slow' ? 'gold' : 'red', 'pace') +
    kpi(a.v + ' / ' + a.loTotal, L('LO सत्यापित-पूर्ण', 'LOs verified'), L('असत्यापित पूर्ण ', 'unverified ') + a.c + ' · ' + L('जारी ', 'going ') + (a.g + a.s), 'teal', 'lostatus', pct(a.v, a.loTotal)) +
    kpi(a.held, L('सत्र हुए', 'Sessions held'), L('नहीं हुए ', 'not held ') + a.notHeld, '', 'notheld') +
    kpi(a.att === null ? '—' : a.att + '%', L('औसत उपस्थिति', 'Avg attendance'), a.lowDays + L(' कम-उपस्थिति दिन', ' low-attendance days'), 'gold', 'attendance', a.att || 0) +
    kpi(a.remS, L('उपचारात्मक सत्र', 'Remedial sessions'), a.remN + L(' छात्र-बार', ' student-times'), 'purple', 'attendance') +
    kpi(ck + '%', L('Check-in अनुपालन', 'Check-in compliance'), L('VT औसत (Admin कैलेंडर)', 'VT average (Admin calendar)'), ck >= 80 ? 'teal' : 'red', 'checkin', ck) +
    kpi(openC, L('खुली टिप्पणियाँ', 'Open comments'), overC ? '<span class="flag">' + overC + L(' समय निकल गया', ' overdue') + '</span>' : '', overC ? 'red' : '') + '</div>' +
    card('cCum', L('कुल इकाई / LO स्थिति (संख्या व %)', 'Cumulative unit / LO status (count & %)'), 'lostatus') +
    '<div class="grid g2">' + card('cCov', L('कवरेज व Pace – समूह-वार', 'Coverage & pace by group'), 'pace', '<select id="sumBy" style="width:auto;min-height:30px">' + [['district', L('ज़िला', 'District')], ['vtp', 'VTP'], ['jrName', L('जॉब रोल', 'Job role')], ['school', L('स्कूल', 'School')]].map(function (x) { return opt(x[0], x[1], A.sub.sumBy || 'district'); }).join('') + '</select>') +
    card('cLo', L('LO स्थिति – जॉब रोल-वार', 'LO status by job role'), 'lostatus') + card('cSt', L('कक्षाओं की स्थिति', 'Class status'), 'pace') + card('cNh', L('सत्र न होने के कारण', 'Reasons not held'), 'notheld') + '</div>';
  var us = { n: 0, s: 0, g: 0, c: 0, v: 0 }; S.forEach(function (x) { unitsOf(x).forEach(function (u) { us[u.status]++; }); });
  var uT = us.n + us.s + us.g + us.c + us.v, lo = { n: a.nn, s: a.s, g: a.g, c: a.c, v: a.v };
  var cards = function (o, tot, what) { return '<div class="small" style="margin:6px 0 4px"><b>' + what + '</b> · ' + L('कुल ', 'total ') + tot + '</div><div class="stcards">' + ['n', 's', 'g', 'c', 'v'].map(function (k) { return '<div class="sc ' + k + '"><b>' + o[k] + '</b><span>' + esc(LL(LV[k])) + ' · ' + (tot ? Math.round(o[k] / tot * 100) : 0) + '%</span></div>'; }).join('') + '</div>'; };
  body('cCum').innerHTML = cards(us, uT, L('इकाइयाँ (हर कक्षा की)', 'Units (per class)')) + cards(lo, a.loTotal, L('LO (हर कक्षा के)', 'LOs (per class)')) +
    '<p class="tiny muted">' + L('इकाई: सभी LO शुरू नहीं = शुरू नहीं; सभी सत्यापित = सत्यापित; सभी पूर्ण (कुछ असत्यापित) = पूर्ण-असत्यापित; कोई LO जारी/पूर्ण = जारी; बाकी = शुरू हुआ।', 'Unit: all LOs not started = not started; all verified = verified; all complete (some unverified) = complete-unverified; any LO going/complete = going; else started.') + '</p>';
  var by = A.sub.sumBy || 'district', g = groupBy(S, function (s) { return s[by]; }), keys = Object.keys(g).sort();
  chart(body('cCov'), 'cov', { type: 'bar', data: { labels: keys, datasets: [{ label: L('कवरेज %', 'Coverage %'), data: keys.map(function (k) { return agg(g[k]).cov; }), backgroundColor: COL.teal }, { label: 'Pace %', data: keys.map(function (k) { return agg(g[k]).pace; }), backgroundColor: COL.gold }] }, options: { scales: { y: { beginAtZero: true } } } });
  var gj = groupBy(S, function (s) { return s.jrName; }), kj = Object.keys(gj).sort();
  chart(body('cLo'), 'lo', { type: 'bar', data: { labels: kj, datasets: [['v', COL.teal], ['c', COL.gold], ['g', COL.powder], ['s', '#c9b3d8'], ['nn', '#e3e3de']].map(function (x) { return { label: LL(LV[x[0] === 'nn' ? 'n' : x[0]]), data: kj.map(function (k) { return agg(gj[k])[x[0]]; }), backgroundColor: x[1] }; }) }, options: { indexAxis: 'y', scales: { x: { stacked: true }, y: { stacked: true } } } });
  chart(body('cSt'), 'st', { type: 'doughnut', data: { labels: [L('समय पर', 'On track'), L('थोड़ा पीछे', 'Slightly behind'), L('बहुत पीछे', 'Far behind'), L('अभी नहीं', 'Not yet')], datasets: [{ data: [a.st.ok, a.st.slow, a.st.behind, a.st.na], backgroundColor: [COL.teal, COL.slow, COL.red, COL.grey] }] } }, 'short');
  var rs = {}; S.forEach(function (s) { Object.keys(s.reasons || {}).forEach(function (k) { rs[k] = (rs[k] || 0) + s.reasons[k]; }); });
  var rk = Object.keys(rs).sort(function (x, y) { return rs[y] - rs[x]; });
  if (rk.length) chart(body('cNh'), 'nh', { type: 'bar', data: { labels: rk.map(reasonTxt), datasets: [{ label: L('दिन', 'Days'), data: rk.map(function (k) { return rs[k]; }), backgroundColor: COL.purple }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } }, 'short');
  else body('cNh').innerHTML = '<p class="empty">' + L('कोई नहीं', 'None') + '</p>';
  $('#sumBy').onchange = function () { A.sub.sumBy = this.value; renderPage(); };
  bindInfo(c);
};

/* ================= 2. CLASS & LO STATUS ================= */
PAGE_FN.classes = function (c) {
  c.innerHTML = card('tCls', L('कक्षा-वार प्रगति – राज्य → ज़िला → ब्लॉक → स्कूल → कक्षा (पंक्ति खोलें; कक्षा → इकाई → LO)', 'Progress – State → District → Block → School → Class (open a row; class → units → LOs)'), 'dimtree');
  treeTable(body('tCls'), SEC());
};
/* v2.2 grouped, collapsible class table */
var TREE_LV = [['state', 'राज्य|State'], ['district', 'ज़िला|District'], ['block', 'ब्लॉक|Block'], ['school', 'स्कूल|School'], ['class', 'कक्षा|Class']];
var TREE_GEO = { id: 'geo', lv: TREE_LV, f: [null, function (s) { return s.district || '—'; }, function (s) { return s.block || '—'; }, function (s) { return s.udise; }],
  nm: [null, null, null, function (r) { return r[0].school; }], sub: [null, null, null, function (r) { return r[0].udise + ' · ' + r[0].vtName; }] };
function treeTable(host, all, cfgIn) {
  var C = cfgIn || TREE_GEO, TL = C.lv, LEAF = TL.length - 1;
  A.trees = A.trees || {}; var T = A.trees[C.id] = A.trees[C.id] || { open: { st: true }, q: '', sort: 'name', init: false };
  var dists = {}; all.forEach(function (s) { dists[s.district || '—'] = 1; });
  if (!T.init) { T.init = true; if (C.id === 'geo' && Object.keys(dists).length === 1) T.open['st|' + Object.keys(dists)[0]] = true; }
  host.innerHTML = '<div class="tools" style="margin-bottom:8px;flex-wrap:wrap;gap:6px"><input placeholder="🔍 ' + L('खोजें (स्कूल, VT, जॉब रोल…)', 'Search (school, VT, job role…)') + '" id="trQ" value="' + esc(T.q) + '">' +
    '<label class="tiny">' + L('यहाँ तक खोलें', 'Show down to') + ' <select id="trLv">' + TL.slice(1).map(function (l, i) { return '<option value="' + (i + 1) + '"' + (T.depth === i + 1 ? ' selected' : '') + '>' + esc(LL(l[1])) + '</option>'; }).join('') + '</select></label>' +
    '<label class="tiny">' + L('क्रम', 'Sort') + ' <select id="trSort"><option value="name">' + L('नाम', 'Name') + '</option><option value="cov"' + (T.sort === 'cov' ? ' selected' : '') + '>' + L('कवरेज (कम पहले)', 'Coverage (low first)') + '</option><option value="pace"' + (T.sort === 'pace' ? ' selected' : '') + '>' + L('Pace (कम पहले)', 'Pace (low first)') + '</option></select></label>' +
    '<button class="btn ghost sm" id="trAll">⊞ ' + L('सब खोलें', 'Expand all') + '</button><button class="btn ghost sm" id="trNone">⊟ ' + L('सब बंद', 'Collapse all') + '</button>' +
    '<button class="btn ghost sm" id="trX">⬇ Excel</button><button class="btn ghost sm" id="trC">⬇ CSV</button></div><div class="tw"><table class="t tree" id="trT"></table></div>';
  var nodes = [];
  function build() {
    var q = T.q.trim().toLowerCase(), list = all.filter(function (s) { return !q || [s.school, s.udise, s.vtName, s.vt, s.vtp, s.secLabel, s.district, s.block].join(' ').toLowerCase().indexOf(q) >= 0; });
    var ord = function (a, b) { if (T.sort === 'cov') return a.g.cov - b.g.cov; if (T.sort === 'pace') return (a.g.pace === null ? 999 : a.g.pace) - (b.g.pace === null ? 999 : b.g.pace); return String(a.name).localeCompare(String(b.name)); };
    var mk = function (lvl, id, name, sub, rows) { return { lvl: lvl, id: id, name: name, sub: sub, rows: rows, g: agg(rows) }; };
    var kids = function (rows, lvl, pid) {
      if (lvl === LEAF) return rows.map(function (s) { var n = mk(LEAF, 'c:' + s.id, C.id === 'geo' ? s.secLabel : s.school + ' – ' + s.secLabel, s.vtName + ' · ' + s.vt + ' · ' + s.district, [s]); n.sec = s; return n; }).sort(ord);
      var g = groupBy(rows, C.f[lvl]);
      return Object.keys(g).map(function (k) { var r = g[k], nm = C.nm[lvl] ? C.nm[lvl](r, k) : k, sub = C.sub[lvl] ? C.sub[lvl](r, k) : ''; return mk(lvl, pid + '|' + k, nm, sub, r); }).sort(ord);
    };
    nodes = [];
    var walk = function (n) { nodes.push(n); if (n.lvl < LEAF && T.open[n.id]) kids(n.rows, n.lvl + 1, n.id).forEach(walk); };
    var root = mk(0, 'st', L('उत्तर प्रदेश – सभी', 'Uttar Pradesh – all'), '', list); walk(root);
    T.allNodes = function () { var out = []; var w = function (n) { out.push(n); if (n.lvl < LEAF) kids(n.rows, n.lvl + 1, n.id).forEach(w); }; w(root); return out; };
  }
  function cnt(g) { return '<span class="tiny">✓' + g.v + ' ◉' + g.c + ' ◑' + (g.g + g.s) + ' ○' + g.nn + '</span>'; }
  function draw() {
    build();
    var h = '<thead><tr><th>' + L('नाम', 'Name') + '</th><th class="num">' + L('कक्षाएँ', 'Classes') + '</th><th>' + L('कवरेज (पिछला + ऐप)', 'Coverage (past + app)') + '</th><th>' + L('सत्र-अंत तक', 'By term end') + '</th><th>Pace</th><th>' + L('थ्योरी / प्रैक्टिकल', 'Theory / practical') + '</th><th>LO ✓/◉/◑/○</th><th class="num">' + L('सत्र', 'Sessions') + '</th><th class="num">' + L('उपस्थिति', 'Att.') + '</th><th>' + L('अंतिम', 'Last') + '</th></tr></thead><tbody>';
    nodes.forEach(function (n) {
      var g = n.g, s = n.sec, open = T.open[n.id], vts = {}; n.rows.forEach(function (x) { vts[x.vt] = 1; });
      var last = n.rows.reduce(function (m, x) { return x.lastDate && x.lastDate > m ? x.lastDate : m; }, '');
      var gx = aggPast(n.rows);
      h += '<tr class="click lv' + n.lvl + (n.lvl === LEAF ? ' lv4' : '') + (open ? ' open' : '') + '" data-tn="' + esc(n.id) + '"><td style="padding-left:' + (6 + n.lvl * 16) + 'px"><span class="caret2">' + (open ? '▾' : '▸') + '</span> <span class="tiny muted">' + esc(LL(TL[n.lvl][1])) + '</span> <b>' + esc(n.name) + '</b>' +
        (n.sub ? '<div class="tiny muted" style="padding-left:16px">' + esc(n.sub) + (s ? ' · ' + esc(s.vtp) : '') + '</div>' : (n.lvl < 3 ? '<div class="tiny muted" style="padding-left:16px">' + Object.keys(groupBy(n.rows, function (x) { return x.udise; })).length + L(' स्कूल · ', ' schools · ') + Object.keys(vts).length + ' VT</div>' : '')) + '</td>' +
        '<td class="num">' + g.n + '</td><td style="min-width:120px">' + g.cov + '%' + (gx.pastCov ? ' <span class="tiny muted">(' + L('पिछला ', 'past ') + gx.pastCov + '%)</span>' : '') + covBar(g.cov, gx.pastCov, g.el) + '</td>' +
        '<td class="small">' + (s ? (s.finish ? (s.finish.ok ? '✅' : '🔴 −' + s.finish.short + L(' घं.', ' h')) : '—') : '✅ ' + gx.finOk + ' · 🔴 ' + gx.finNo) + '</td>' +
        '<td>' + statusPill(g.status) + (g.pace !== null ? ' ' + g.pace + '%' : '') + (s && s.eta ? '<div class="tiny ' + (s.etaLate ? 'flag' : 'muted') + '">' + L('अनु. समाप्ति ', 'proj. ') + fmtD(s.eta) + '</div>' : '') + '</td>' +
        '<td style="min-width:190px">' + tpBar('t', g.thU, g.thP) + tpBar('p', g.prU, g.prP) + '</td><td>' + cnt(g) + '</td>' +
        '<td class="num">' + g.held + (g.notHeld ? ' <span class="tiny muted">(+' + g.notHeld + ' ✕)</span>' : '') + '</td><td class="num">' + pctTxt(g.att) + '</td><td class="small">' + (last ? fmtD(last) : '—') + '</td></tr>';
      if (n.lvl === LEAF && open) h += '<tr><td class="exp" colspan="10" data-exp="' + esc(n.id) + '"></td></tr>';
    });
    if (!nodes[0].rows.length) h += '<tr><td colspan="10" class="empty">' + L('कोई पंक्ति नहीं', 'No rows') + '</td></tr>';
    var t = $('#trT', host); t.innerHTML = h + '</tbody>';
    $$('[data-tn]', t).forEach(function (tr) { tr.onclick = function (e) { if (e.target.closest('button,a,select,input,.info')) return; T.open[tr.dataset.tn] = !T.open[tr.dataset.tn]; T.depth = null; draw(); }; });
    $$('[data-exp]', t).forEach(function (td) { var n = nodes.filter(function (x) { return x.id === td.dataset.exp; })[0]; if (n) expandClass(td, n.sec); });
    bindInfo(t);
  }
  var setDepth = function (d) { T.depth = d; T.open = {}; T.allNodes().forEach(function (n) { if (n.lvl < d) T.open[n.id] = true; }); draw(); };
  T.depth = T.depth && T.depth <= LEAF ? T.depth : null;
  var qi = $('#trQ', host); qi.oninput = function () { T.q = qi.value; draw(); };
  $('#trLv', host).onchange = function () { setDepth(Number(this.value)); };
  $('#trSort', host).onchange = function () { T.sort = this.value; draw(); };
  $('#trAll', host).onclick = function () { setDepth(LEAF); };
  $('#trNone', host).onclick = function () { T.open = { st: true }; T.depth = null; draw(); };
  var exp = function (kind) {
    var head = [L('स्तर', 'Level'), L('नाम', 'Name'), L('ज़िला', 'District'), L('ब्लॉक', 'Block'), L('स्कूल', 'School'), 'UDISE', 'VT', 'VTP', L('जॉब रोल', 'Job role'), L('कक्षा', 'Class'), L('कक्षाएँ', 'Classes'), L('कवरेज %', 'Coverage %'), L('पिछला रिकॉर्ड %', 'Past record %'), L('सत्र-अंत: पूरा होगा', 'Term end: will finish'), L('सत्र-अंत: नहीं', 'Term end: won\'t'), L('कमी घं.', 'Hours short'), 'Pace %', L('थ्योरी घं. (पढ़ाए/तय)', 'Theory h (done/plan)'), L('प्रैक्टिकल घं. (पढ़ाए/तय)', 'Practical h (done/plan)'), 'LO ✓', 'LO ◉', 'LO ◑', 'LO ○', L('सत्र', 'Sessions'), L('उपस्थिति %', 'Att. %')];
    var data = [head].concat(T.allNodes().map(function (n) { var g = n.g, gx = aggPast(n.rows), x = n.rows[0] || {}, leaf = n.lvl === LEAF, one = function (k) { var v = {}; n.rows.forEach(function (r) { v[r[k]] = 1; }); return Object.keys(v).length === 1 ? x[k] : ''; };
      return [LL(TL[n.lvl][1]), n.name, one('district'), one('block'), one('school'), one('udise'), leaf ? x.vtName + ' (' + x.vt + ')' : '', one('vtp'), one('jrName'), one('cls'), g.n, g.cov, gx.pastCov, gx.finOk, gx.finNo, gx.short, g.pace === null ? '' : g.pace, r1(g.thU) + '/' + r1(g.thP), r1(g.prU) + '/' + r1(g.prP), g.v, g.c, g.g + g.s, g.nn, g.held, g.att === null ? '' : g.att]; }));
    saveRows('VCT_' + C.id + '_levels', data, kind);
  };
  $('#trX', host).onclick = function () { exp('xlsx'); }; $('#trC', host).onclick = function () { exp('csv'); };
  draw();
}
/* theory / practical bar: done hours (capped at plan) vs planned; "—" when the curriculum has none */
function tpBar(k, done, plan) {
  var lab = k === 't' ? L('थ्यो', 'Th') : L('प्रै', 'Pr');
  if (!(plan > 0.05)) return '<div class="tpb"><span>' + lab + '</span><span class="tiny muted">—</span></div>';
  var d = Math.min(Number(done) || 0, plan), p = Math.round(d / plan * 100);
  return '<div class="tpb"><span>' + lab + '</span><div class="bar ' + (k === 't' ? 'bt' : 'bp') + '"><i style="width:' + p + '%"></i></div><span class="tiny">' + r1(d) + '/' + r1(plan) + ' · ' + p + '%</span></div>';
}
function expandClass(td, s) {
  var units = unitsOf(s);
  td.innerHTML = '<div class="small" style="margin-bottom:6px">' + L('सत्र तिथियाँ: ', 'Term: ') + fmtD(s.termStart) + ' → ' + fmtD(s.termEnd) + (s.termOwn ? ' <b>(' + L('कक्षा की अपनी', 'own') + ': ' + esc(s.termReason) + ')</b>' : '') + ' · ' + L('नामांकन ', 'Enrolled ') + (s.enB + s.enG) + ' (' + L('बा ', 'B ') + s.enB + ' / ' + L('बालि ', 'G ') + s.enG + ') · ' + s.ppw + L(' पीरियड/सप्ताह × ', ' periods/week × ') + s.mpp + L(' मि.', ' min') + ' · ' + L('उपचारात्मक ', 'remedial ') + s.remSessions + '/' + s.remStudents + '</div>' +
    '<div class="thpr-legend tiny"><span><i class="bt"></i>' + L('थ्योरी', 'Theory') + '</span><span><i class="bp"></i>' + L('प्रैक्टिकल', 'Practical') + '</span><span class="muted">' + L('इकाई पर टैप करें → LO-वार स्थिति', 'Tap a unit → LO-wise status') + '</span></div>' +
    units.map(function (u) {
      return '<details class="u"><summary class="unitrow2"><span class="caret">▸</span><span><b>' + u.part + '-' + u.u + '</b> ' + esc(u.name) + '<div class="tiny muted">' + u.los.length + ' LO · ✓' + u.st.v + ' ◉' + u.st.c + ' ◑' + (u.st.g + u.st.s) + ' ○' + u.st.n + '</div></span>' +
        '<span>' + tpBar('t', u.thU, u.th) + tpBar('p', u.prU, u.pr) + '</span><span class="num">' + u.pct + '%</span><span>' + lvPill(u.status) + '</span></summary><div class="lo-list">' +
        u.los.map(function (r) { var l = A.data.los[r[1]]; return '<div class="lo-row2"><span><b>' + esc(loShortName(r[1])) + '</b> ' + esc(LANG === 'hi' && l[5] ? l[5] : l[4]) + (r[5] && r[2] === 'c' ? '<div class="tiny flag">' + esc(whyText(r[5])) + '</div>' : '') + (r[10] ? '<div class="tiny flag">' + esc({ rush: L('जल्दी पूर्ण', 'rushed'), drag: L('लंबा खिंचा', 'dragging'), full: L('घंटे पूरे, स्थिति बाकी', 'hours full, status pending') }[r[10]]) + '</div>' : '') +
          '<div class="tiny muted">' + r[3] + '/' + l[6] + L(' घं. · ', ' h · ') + r[8] + L(' सत्र', ' sess.') + (r[9] ? ' · ' + fmtD(r[9]) : '') + (r[11] ? ' · ' + L('उपचा. ', 'rem. ') + r[11] + L(' घं.', ' h') : '') + '</div></span>' +
          '<span>' + tpBar('t', r[6], l[7]) + tpBar('p', r[7], l[8]) + '</span><span class="num">' + r[4] + '%</span><span>' + lvPill(r[2]) + '</span></div>'; }).join('') + '</div></details>';
    }).join('') + '<div class="legend" style="margin-top:6px"><span><i class="h-v"></i>' + LL(LV.v) + '</span><span><i class="h-c"></i>' + LL(LV.c) + '</span><span><i class="h-g"></i>' + LL(LV.g) + '</span><span><i class="h-n"></i>' + LL(LV.n) + '</span></div>';
}

/* ================= 3. RANKING & PENDING ================= */
PAGE_FN.ranking = function (c) {
  var lvl = A.sub.rank || 'district', LV2 = [['district', L('ज़िला', 'District')], ['block', L('ब्लॉक', 'Block')], ['school', L('स्कूल', 'School')], ['vt', 'VT'], ['vtp', 'VTP'], ['jrName', L('जॉब रोल', 'Job role')]];
  c.innerHTML = card('tRank', L('रैंकिंग', 'Ranking'), 'ranking', '<div class="chips">' + LV2.map(function (x) { return '<button class="chip' + (lvl === x[0] ? ' on' : '') + '" data-rk="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>') +
    '<div class="grid g2" style="margin-top:14px">' + card('pNo', L('शेष: एंट्री नहीं / छूटे दिन', 'Pending: no entry / missed days'), 'checkin') + card('pBehind', L('शेष: बहुत पीछे कक्षाएँ', 'Pending: classes far behind'), 'pace') +
    card('pVer', L('शेष: सत्यापन बाकी LO', 'Pending: LOs awaiting verification'), 'lostatus', '', 'span2') + '</div>';
  $$('[data-rk]').forEach(function (b) { b.onclick = function () { A.sub.rank = b.dataset.rk; renderPage(); }; });
  var g = groupBy(SEC(), function (s) { return lvl === 'vt' ? s.vtLabel : s[lvl]; }), rows = Object.keys(g).map(function (k) { var a = agg(g[k]); a.key = k; return a; });
  table(body('tRank'), 'rank_' + lvl, [
    { l: '#', num: 1, v: function (r) { return rows.slice().sort(function (x, y) { return y.cov - x.cov; }).indexOf(r) + 1; } },
    { l: LV2.filter(function (x) { return x[0] === lvl; })[0][1], v: function (r) { return r.key; } },
    { l: L('कक्षाएँ', 'Classes'), num: 1, v: function (r) { return r.n; } },
    { l: L('कवरेज', 'Coverage'), num: 1, v: function (r) { return r.cov; }, h: function (r) { return r.cov + '%<div class="bar"><i style="width:' + r.cov + '%"></i><em style="left:' + r.el + '%"></em></div>'; } },
    { l: 'Pace', num: 1, v: function (r) { return r.pace; }, h: function (r) { return statusPill(r.status) + ' ' + pctTxt(r.pace); } },
    { l: L('🟢/🟡/🔴', '🟢/🟡/🔴'), v: function (r) { return r.st.ok + '/' + r.st.slow + '/' + r.st.behind; } },
    { l: L('LO सत्यापित', 'LO verified'), num: 1, v: function (r) { return Math.round(pct(r.v, r.loTotal)); }, h: function (r) { return r.v + '/' + r.loTotal; } },
    { l: L('प्रै. हिस्सा', 'Pr share'), num: 1, v: function (r) { return r.prShare; }, h: function (r) { return pctTxt(r.prShare); } },
    { l: L('उपस्थिति', 'Att.'), num: 1, v: function (r) { return r.att; }, h: function (r) { return pctTxt(r.att); } },
    { l: L('उपचारात्मक', 'Remedial'), num: 1, v: function (r) { return r.remS; }, h: function (r) { return r.remS + ' / ' + r.remN; } }
  ], rows, { sort: 3 });
  var V = VTS().filter(function (v) { return v.noEntry || v.missDays; });
  table(body('pNo'), 'pNo', [{ l: 'VT', v: function (v) { return v.name + ' ' + v.vt; }, h: function (v) { return esc(v.name) + '<div class="tiny muted">' + esc(v.vt) + ' · ' + esc(v.school) + '</div>'; } }, { l: L('ज़िला', 'District'), v: function (v) { return v.district; } },
    { l: L('छूटे दिन (7)', 'Missed (7)'), num: 1, v: function (v) { return v.missDays; } }, { l: L('अंतिम एंट्री', 'Last entry'), v: function (v) { return v.lastEntry; }, h: function (v) { return (v.noEntry ? '<span class="flag">' : '') + fmtD(v.lastEntry) + (v.noEntry ? '</span>' : ''); } }, { l: L('मोबाइल', 'Mobile'), v: function (v) { return v.mobile; } }], V, { sort: 2, search: false });
  table(body('pBehind'), 'pBehind', [{ l: L('कक्षा', 'Class'), v: function (s) { return s.school + ' · ' + s.secLabel; } }, { l: 'VT', v: function (s) { return s.vtName; } }, { l: 'Pace', num: 1, v: function (s) { return s.pace; }, h: function (s) { return statusPill(s.status) + ' ' + pctTxt(s.pace); } }, { l: L('कवरेज', 'Cov.'), num: 1, v: function (s) { return s.cov; }, h: function (s) { return s.cov + '%'; } }],
    SEC().filter(function (s) { return s.status === 'behind'; }), { sort: 2, dir: 1, search: false });
  var ss = secSet(), pend = A.data.lo.filter(function (r) { return ss[r[0]] && r[2] === 'c'; });
  table(body('pVer'), 'pVer', [{ l: L('कक्षा', 'Class'), v: function (r) { var s = ss[r[0]]; return s.school + ' · ' + s.secLabel; } }, { l: 'VT', v: function (r) { return ss[r[0]].vtName; } }, { l: 'LO', v: function (r) { return loName(r[1]); } }, { l: L('घंटे', 'Hours'), v: function (r) { return r[3] + '/' + A.data.los[r[1]][6]; } }, { l: L('कमी', 'Missing'), v: function (r) { return whyText(r[5]); } }, { l: L('अंतिम', 'Last'), v: function (r) { return r[9]; }, h: function (r) { return fmtD(r[9]); } }], pend, { sort: 5 });
  bindInfo(c);
};

/* ================= 4. VT COMPLIANCE ================= */
PAGE_FN.vt = function (c) {
  var V = VTS(), avg = V.length ? Math.round(sum(V, function (v) { return v.ckPct; }) / V.length) : 0;
  c.innerHTML = '<div class="kpis">' + kpi(V.length, 'VT') + kpi(avg + '%', L('औसत Check-in', 'Avg check-in'), L('पहले उपयोग से', 'since start'), avg >= 80 ? 'teal' : 'red', 'checkin', avg) +
    kpi(V.filter(function (v) { return v.missDays; }).length, L('VT जिनके दिन छूटे', 'VTs with missed days'), L('पिछले 7 कार्य-दिवस', 'last 7 working days'), 'gold', 'checkin') + kpi(sum(V, function (v) { return v.late; }), L('देर से एंट्री', 'Late entries'), '', 'red', 'quality') +
    kpi(V.filter(function (v) { return !v.lastSync || Date.now() - v.lastSync > 3 * 864e5; }).length, L('3+ दिन से sync नहीं', 'No sync 3+ days'), '', 'red') + '</div>' + card('tVt', L('VT-वार अनुपालन', 'Compliance by VT'), 'checkin');
  table(body('tVt'), 'vts', [
    { l: 'VT', v: function (v) { return v.name + ' ' + v.vt; }, h: function (v) { return '<a href="#" data-pv="' + esc(v.vt) + '">' + esc(v.name) + '</a><div class="tiny muted">' + esc(v.vt) + ' · ' + esc(v.mobile) + '</div>'; } },
    { l: L('स्कूल', 'School'), v: function (v) { return v.school; }, h: function (v) { return esc(v.school) + '<div class="tiny muted">' + esc(v.district) + ' · ' + esc(v.vtp) + '</div>'; } },
    { l: L('Check-in %', 'Check-in %'), num: 1, v: function (v) { return v.ckPct; }, h: function (v) { return (v.ckPct < 80 ? '<span class="flag">' + v.ckPct + '%</span>' : v.ckPct + '%') + '<div class="tiny muted">' + v.ckDays + '/' + v.ckWork + '</div>'; } },
    { l: L('इस माह', 'This month'), v: function (v) { return v.ckMonth; } }, { l: L('स्ट्रीक', 'Streak'), num: 1, v: function (v) { return v.streak; } },
    { l: L('अंतिम Check-in', 'Last check-in'), v: function (v) { return v.lastCheckin; }, h: function (v) { return fmtD(v.lastCheckin); } },
    { l: L('एंट्री (7 दिन)', 'Entries (7 d)'), num: 1, v: function (v) { return v.entries7; } },
    { l: L('छूटे दिन', 'Missed'), num: 1, v: function (v) { return v.missDays; }, h: function (v) { return v.missDays ? '<span class="flag">' + v.missDays + '</span>' : '0'; } },
    { l: L('देर से', 'Late'), num: 1, v: function (v) { return v.late; } }, { l: 'Void', num: 1, v: function (v) { return v.voids; } },
    { l: L('अंतिम sync', 'Last sync'), v: function (v) { return v.lastSync; }, h: function (v) { return (v.lastSync && Date.now() - v.lastSync < 3 * 864e5 ? '' : '<span class="flag">') + fmtDT(v.lastSync) + '</span><div class="tiny muted">v' + esc(v.appVer || '?') + '</div>'; } },
    { l: L('टिप्पणी', 'Comments'), num: 1, v: function (v) { return v.openComments; }, h: function (v) { return v.openComments + (v.overdueComments ? ' <span class="flag">(' + v.overdueComments + ' ⏰)</span>' : ''); } }
  ], V, { sort: 2, dir: 1, after: function (t) { $$('[data-pv]', t).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); A.sub.profile = 'vt:' + a.dataset.pv; go('profile'); }; }); } });
  bindInfo(c);
};

/* ================= 5. ATTENDANCE & REMEDIAL ================= */
PAGE_FN.attendance = function (c) {
  var S = SEC(), a = agg(S);
  c.innerHTML = '<div class="kpis">' + kpi(a.enrolled, L('VE नामांकन', 'VE enrolment'), L('बालक ', 'boys ') + (a.enrolled - a.girls) + ' · ' + L('बालिका ', 'girls ') + a.girls, 'purple') + kpi(pctTxt(a.att), L('औसत उपस्थिति', 'Avg attendance'), '', 'teal', 'attendance', a.att || 0) +
    kpi(a.lowDays, L('कम-उपस्थिति दिन', 'Low-attendance days'), '< ' + RL.attendance_warn_pct + '%', 'red') + kpi(a.remS, L('उपचारात्मक सत्र', 'Remedial sessions'), '', 'gold', 'attendance') + kpi(a.remN, L('उपचारात्मक छात्र-बार', 'Remedial student-times'), '', 'gold', 'attendance') + '</div>' +
    '<div class="grid g2">' + card('cAttW', L('साप्ताहिक उपस्थिति % व उपचारात्मक छात्र', 'Weekly attendance % & remedial students'), 'attendance') + card('cAttG', L('उपस्थिति – ज़िला-वार', 'Attendance by district'), 'attendance') + '</div>' + card('tAtt', L('कक्षा-वार उपस्थिति व उपचारात्मक', 'Attendance & remedial by class'), 'attendance');
  var ss = secSet(), W = {}; A.data.weeks.forEach(function (r) { if (!ss[r[0]]) return; var w = W[r[1]] = W[r[1]] || [0, 0, 0]; w[0] += r[7]; w[1] += r[8]; w[2] += r[9]; });
  var wk = Object.keys(W).sort().slice(-16);
  chart(body('cAttW'), 'attw', { type: 'bar', data: { labels: wk.map(fmtD), datasets: [{ type: 'line', label: L('उपस्थिति %', 'Attendance %'), data: wk.map(function (k) { return W[k][1] ? Math.round(W[k][0] / W[k][1] * 100) : null; }), borderColor: COL.teal, backgroundColor: COL.teal, yAxisID: 'y' }, { label: L('उपचारात्मक छात्र', 'Remedial students'), data: wk.map(function (k) { return W[k][2]; }), backgroundColor: COL.gold, yAxisID: 'y1' }] },
    options: { scales: { y: { min: 0, max: 100, position: 'left' }, y1: { beginAtZero: true, position: 'right', grid: { drawOnChartArea: false } } } } });
  var g = groupBy(S, function (s) { return s.district; }), k = Object.keys(g).sort();
  chart(body('cAttG'), 'attg', { type: 'bar', data: { labels: k, datasets: [{ label: L('उपस्थिति %', 'Attendance %'), data: k.map(function (x) { return agg(g[x]).att; }), backgroundColor: COL.teal }] }, options: { plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 100 } } } });
  table(body('tAtt'), 'att', [{ l: L('स्कूल', 'School'), v: function (s) { return s.school; } }, { l: L('कक्षा', 'Class'), v: function (s) { return s.secLabel; } }, { l: 'VT', v: function (s) { return s.vtName; } },
    { l: L('नामांकन बा/बालि', 'Enrolled B/G'), v: function (s) { return s.enB + '/' + s.enG; } }, { l: L('सत्र', 'Sessions'), num: 1, v: function (s) { return s.held; } },
    { l: L('उपस्थिति', 'Att.'), num: 1, v: function (s) { return s.att; }, h: function (s) { return s.att !== null && s.att < RL.attendance_warn_pct ? '<span class="flag">' + s.att + '%</span>' : pctTxt(s.att); } },
    { l: L('कम दिन', 'Low days'), num: 1, v: function (s) { return s.lowDays; } }, { l: L('उपचा. सत्र', 'Rem. sessions'), num: 1, v: function (s) { return s.remSessions; } }, { l: L('उपचा. छात्र-बार', 'Rem. student-times'), num: 1, v: function (s) { return s.remStudents; } }, { l: L('उपचा. घंटे', 'Rem. hours'), num: 1, v: function (s) { return s.remH; } }], S, { sort: 5, dir: 1 });
  bindInfo(c);
};

/* ================= 6. WEEKLY TREND ================= */
PAGE_FN.trend = function (c) {
  var S = SEC(), ss = secSet(S), W = {}, planWeek = sum(S, function (s) { return s.weekPlan; });
  A.data.weeks.forEach(function (r) { if (!ss[r[0]]) return; var w = W[r[1]] = W[r[1]] || { th: 0, pr: 0, rem: 0, n: 0, p: 0, e: 0 }; w.th += r[3]; w.pr += r[4]; w.rem += r[5]; w.n += r[6]; w.p += r[7]; w.e += r[8]; });
  var wk = Object.keys(W).sort().slice(-20);
  c.innerHTML = '<div class="grid g2">' + card('cH', L('साप्ताहिक घंटे बनाम तय', 'Weekly hours vs planned'), 'trend', '', 'span2') + card('cN', L('साप्ताहिक सत्र', 'Weekly sessions'), 'trend') + card('cA', L('साप्ताहिक उपस्थिति %', 'Weekly attendance %'), 'trend') + '</div>' + card('tW', L('सप्ताह-वार तालिका', 'Week table'), 'trend');
  chart(body('cH'), 'h', { type: 'bar', data: { labels: wk.map(fmtD), datasets: [{ label: L('थ्योरी', 'Theory'), data: wk.map(function (k) { return r1(W[k].th); }), backgroundColor: COL.primary, stack: 'a' }, { label: L('प्रैक्टिकल', 'Practical'), data: wk.map(function (k) { return r1(W[k].pr); }), backgroundColor: COL.teal, stack: 'a' }, { label: L('उपचारात्मक', 'Remedial'), data: wk.map(function (k) { return r1(W[k].rem); }), backgroundColor: COL.gold, stack: 'a' },
    { type: 'line', label: L('तय घंटे', 'Planned hours'), data: wk.map(function () { return r1(planWeek); }), borderColor: COL.red, borderDash: [6, 4], pointRadius: 0 }] }, options: { scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } } } }, 'tall');
  chart(body('cN'), 'n', { type: 'line', data: { labels: wk.map(fmtD), datasets: [{ label: L('सत्र', 'Sessions'), data: wk.map(function (k) { return W[k].n; }), borderColor: COL.purple, backgroundColor: COL.purple }] } }, 'short');
  chart(body('cA'), 'a', { type: 'line', data: { labels: wk.map(fmtD), datasets: [{ label: '%', data: wk.map(function (k) { return W[k].e ? Math.round(W[k].p / W[k].e * 100) : null; }), borderColor: COL.teal, backgroundColor: COL.teal }] }, options: { scales: { y: { min: 0, max: 100 } } } }, 'short');
  table(body('tW'), 'weeks', [{ l: L('सप्ताह (सोम)', 'Week (Mon)'), v: function (k) { return k; }, h: function (k) { return fmtD(k); } }, { l: L('सत्र', 'Sessions'), num: 1, v: function (k) { return W[k].n; } }, { l: L('थ्योरी घं.', 'Theory h'), num: 1, v: function (k) { return r1(W[k].th); } }, { l: L('प्रैक्टिकल घं.', 'Practical h'), num: 1, v: function (k) { return r1(W[k].pr); } },
    { l: L('उपचा. घं.', 'Remedial h'), num: 1, v: function (k) { return r1(W[k].rem); } }, { l: L('तय घं.', 'Planned h'), num: 1, v: function () { return r1(planWeek); } }, { l: L('उपस्थिति', 'Att.'), num: 1, v: function (k) { return W[k].e ? Math.round(W[k].p / W[k].e * 100) : null; } }], wk.slice().reverse(), { search: false });
  bindInfo(c);
};

/* ================= 7. DATA QUALITY ================= */
var QT = { pastwarn: 'पिछला रिकॉर्ड: घंटे ज़्यादा|Past record: hours too high', dup: 'दोहरी एंट्री|Duplicate entry', late: 'देर से एंट्री|Late entry', 'void': 'Void एंट्री|Void entry', gps: 'खराब GPS|Poor GPS', cktime: 'Check-in समय बाहर|Check-in out of hours', rush: 'जल्दी पूर्ण LO|Rushed LO', drag: 'लंबा खिंचा LO|Dragging LO', full: 'घंटे पूरे, स्थिति बाकी|Hours full, status pending', noentry: 'एंट्री नहीं|No entry' };
PAGE_FN.quality = function (c) {
  var ss = secSet(), vs = {}; VTS().forEach(function (v) { vs[String(v.vt).toLowerCase()] = v; });
  var Q = A.data.quality.filter(function (q) { return q[1] ? ss[q[1]] : vs[String(q[2]).toLowerCase()]; }), cnt = {}, f = A.sub.qf || '';
  Q.forEach(function (q) { cnt[q[0]] = (cnt[q[0]] || 0) + 1; });
  c.innerHTML = '<div class="kpis">' + Object.keys(QT).map(function (k) { return '<div class="kpi ' + (f === k ? 'teal' : cnt[k] ? 'red' : '') + '" data-qf="' + k + '" style="cursor:pointer"><div class="v">' + (cnt[k] || 0) + '</div><div class="l">' + esc(LL(QT[k])) + '</div></div>'; }).join('') + '</div>' + card('tQ', L('फ़्लैग सूची', 'Flag list') + (f ? ' – ' + esc(LL(QT[f])) + ' <a href="#" id="qAll" class="small">(' + L('सभी', 'all') + ')</a>' : ''), 'quality');
  $$('[data-qf]').forEach(function (k) { k.onclick = function () { A.sub.qf = A.sub.qf === k.dataset.qf ? '' : k.dataset.qf; renderPage(); }; });
  var qa = $('#qAll'); if (qa) qa.onclick = function (e) { e.preventDefault(); A.sub.qf = ''; renderPage(); };
  table(body('tQ'), 'quality', [{ l: L('प्रकार', 'Type'), v: function (q) { return LL(QT[q[0]] || q[0]); } }, { l: L('तारीख', 'Date'), v: function (q) { return q[3]; }, h: function (q) { return fmtD(q[3]); } },
    { l: 'VT', v: function (q) { var v = vs[String(q[2]).toLowerCase()] || {}; return (v.name || '') + ' ' + q[2]; } }, { l: L('कक्षा', 'Class'), v: function (q) { var s = ss[q[1]]; return s ? s.school + ' · ' + s.secLabel : ''; } },
    { l: L('विवरण', 'Detail'), v: function (q) { var d = String(q[4] || ''), id = d.split(' · ')[0]; return A.data.los[id] ? loName(id) + ' · ' + d.split(' · ')[1] : d; } }], Q.filter(function (q) { return !f || q[0] === f; }), { sort: 1 });
  bindInfo(c);
};

/* ================= 8. SCHOOL / VT PROFILE ================= */
PAGE_FN.profile = function (c) {
  var V = VTS(), sel = A.sub.profile || (V[0] ? 'vt:' + V[0].vt : '');
  var schools = {}; SEC().forEach(function (s) { schools[s.udise] = s.school; });
  c.innerHTML = '<div class="card"><label>' + L('स्कूल या VT चुनें', 'Choose a school or VT') + '</label><select id="pSel"><optgroup label="VT">' + V.map(function (v) { return opt('vt:' + v.vt, v.name + ' (' + v.vt + ') – ' + v.school, sel); }).join('') + '</optgroup><optgroup label="' + L('स्कूल', 'School') + '">' + Object.keys(schools).sort(function (a, b) { return schools[a] < schools[b] ? -1 : 1; }).map(function (u) { return opt('sc:' + u, schools[u] + ' (' + u + ')', sel); }).join('') + '</optgroup></select></div><div id="pBody"></div>';
  $('#pSel').onchange = function () { A.sub.profile = this.value; renderPage(); };
  if (!sel) return;
  var kind = sel.slice(0, 2), id = sel.slice(3), secs = A.data.sections.filter(function (s) { return kind === 'vt' ? String(s.vt).toLowerCase() === id.toLowerCase() : s.udise === id; });
  var vts = {}; secs.forEach(function (s) { vts[String(s.vt).toLowerCase()] = A.data.vtById[String(s.vt).toLowerCase()]; });
  var vlist = Object.keys(vts).map(function (k) { return vts[k]; }).filter(Boolean), s0 = secs[0] || {}, a = agg(secs);
  var h = '<div class="prof-h"><div class="card"><h2>🏫 ' + esc(s0.school) + '</h2><p class="small">UDISE ' + esc(s0.udise) + '<br>' + esc(s0.district) + ' · ' + esc(s0.block) + '<br>VTP: ' + esc(s0.vtp) + '</p></div>' +
    vlist.map(function (v) { return '<div class="card"><h2>👤 ' + esc(v.name) + '</h2><p class="small">' + esc(v.vt) + ' · 📞 ' + esc(v.mobile) + '<br>' + L('Check-in ', 'Check-in ') + v.ckPct + '% (' + v.ckDays + '/' + v.ckWork + ') · ' + L('स्ट्रीक ', 'streak ') + v.streak + '<br>' + L('अंतिम एंट्री ', 'Last entry ') + fmtD(v.lastEntry) + ' · ' + L('अंतिम sync ', 'last sync ') + fmtDT(v.lastSync) + ' · v' + esc(v.appVer || '?') + '<br>' + L('खुली टिप्पणियाँ ', 'Open comments ') + v.openComments + (A.data.meta.canComment ? ' · <a href="#" data-cmv="' + esc(v.vt) + '">💬 ' + L('टिप्पणी लिखें', 'Write a comment') + '</a>' : '') + '</p></div>'; }).join('') +
    '<div class="card"><h2>' + L('कुल', 'Total') + '</h2><p class="small">' + L('कक्षाएँ ', 'Classes ') + a.n + ' · ' + L('कवरेज ', 'coverage ') + a.cov + '% · Pace ' + pctTxt(a.pace) + '<br>' + L('सत्र ', 'sessions ') + a.held + ' (+' + a.notHeld + ' ✕) · ' + L('उपस्थिति ', 'attendance ') + pctTxt(a.att) + '<br>' + L('उपचारात्मक ', 'remedial ') + a.remS + ' / ' + a.remN + '</p></div></div>' +
    secs.map(function (s) { return '<div class="card"><div class="card-h"><h2>' + esc(s.secLabel) + '</h2>' + statusPill(s.status) + '</div><div class="kpis" style="margin:0">' + kpi(s.cov + '%', L('कवरेज', 'Coverage'), '', 'teal', null, s.cov, s.el) + kpi(pctTxt(s.pace), 'Pace') + kpi(s.eta ? fmtD(s.eta) : '—', L('अनु. समाप्ति', 'Proj. finish'), s.etaLate ? '<span class="flag">' + L('सत्र-अंत के बाद', 'after term end') + '</span>' : '') + kpi(pctTxt(s.att), L('उपस्थिति', 'Attendance'), s.held + L(' सत्र', ' sessions')) + kpi(s.cnt.v + '/' + (s.cnt.v + s.cnt.c + s.cnt.g + s.cnt.s + s.cnt.n), L('LO सत्यापित', 'LOs verified')) + '</div><div id="u_' + esc(s.id) + '"></div></div>'; }).join('') +
    card('pSes', L('हाल की एंट्री', 'Recent entries')) + card('pCk', L('हाल के Check-in (30 दिन)', 'Recent check-ins (30 days)'));
  $('#pBody').innerHTML = h;
  secs.forEach(function (s) { expandClass($('#u_' + s.id.replace(/([^\w-])/g, '\\$1')), s); });
  var ids = secSet(secs), ses = A.data.sessions.filter(function (r) { return ids[r[1]]; }).sort(function (x, y) { return x[2] < y[2] ? 1 : -1; });
  table(body('pSes'), 'pses', [{ l: L('तारीख', 'Date'), v: function (r) { return r[2]; }, h: function (r) { return fmtD(r[2]) + (r[11] ? ' <span class="flag">' + L('देर', 'late') + '</span>' : '') + (r[12] ? ' <span class="pill st-na">VOID</span>' : ''); } }, { l: L('कक्षा', 'Class'), v: function (r) { return ids[r[1]].secLabel; } },
    { l: L('हुआ', 'Held'), v: function (r) { return r[3] ? '✓ ' + r[5] + ' × ' + r[6] + L(' घं.', ' h') : '✕ ' + reasonTxt(r[4]); } }, { l: 'LO', v: function (r) { return String(r[7]).split(',').filter(Boolean).map(loShortName).join(', ') + (r[14] ? ' ✓' + String(r[14]).split(',').map(loShortName).join(',') : ''); } },
    { l: L('उपस्थित', 'Present'), v: function (r) { return r[3] ? r[8] + '/' + r[9] : ''; } }, { l: L('उपचा.', 'Rem.'), num: 1, v: function (r) { return r[10] || ''; } }, { l: L('चेतावनी / टिप्पणी', 'Warnings / remarks'), v: function (r) { return [r[13], r[15]].filter(Boolean).join(' · '); } }], ses, { search: false, limit: 30 });
  var vk = {}; vlist.forEach(function (v) { vk[String(v.vt).toLowerCase()] = 1; });
  var cks = A.data.checkins.filter(function (r) { return vk[String(r[0]).toLowerCase()]; }).sort(function (x, y) { return x[1] < y[1] ? 1 : -1; });
  body('pCk').innerHTML = cks.length ? '<div class="photos">' + cks.slice(0, 24).map(function (r) { return '<div>' + (r[6] ? photoBox(r[6], fmtD(r[1]) + ' ' + r[2]) : '<div class="ph">—</div>') + '<div class="tiny" style="margin-top:3px">' + fmtD(r[1]) + ' ' + esc(r[2]) + ' · <a href="https://maps.google.com/?q=' + r[3] + ',' + r[4] + '" target="_blank" rel="noopener">📍 ±' + r[5] + 'm</a></div></div>'; }).join('') + '</div>' : '<p class="empty">—</p>';
  bindPhotos(c);
  $$('[data-cmv]').forEach(function (x) { x.onclick = function (e) { e.preventDefault(); go('comments'); }; });
};

/* ================= 9. COMMENTS ================= */
PAGE_FN.comments = function (c) { CM.render(c); };


/* ================= v2.3 VTP / JOB ROLE / SECTOR TRACKING ================= */
/* past-record share, term-end check and fill status of a set of classes */
function aggPast(list) {
  var P = 0, pc = 0, ok = 0, no = 0, short = 0, full = 0, part = 0, none = 0, tot = pastTotal();
  list.forEach(function (s) { P += s.P || 0; pc += s.past ? s.past.C || 0 : 0; if (s.finish) { if (s.finish.ok) ok++; else { no++; short += s.finish.short || 0; } } var m = s.past ? s.past.months : 0; if (m >= tot) full++; else if (m > 0) part++; else none++; });
  return { pastCov: P ? Math.round(pc / P * 100) : 0, finOk: ok, finNo: no, short: Math.round(short), fillFull: full, fillPart: part, fillNone: none };
}
function pastTotal() { var w = A.data.meta.pastWin || {}, a = String(w.from || '2026-04'), b = String(w.to || '2026-12'); return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + 1; }
function covBar(cov, past, el) { past = Math.min(past || 0, cov); return '<div class="bar two"><i class="pp" style="width:' + past + '%"></i><i style="width:' + Math.max(0, cov - past) + '%"></i>' + (el !== undefined ? '<em style="left:' + el + '%"></em>' : '') + '</div>'; }
var DIMS = {
  vtpw: { key: 'vtp', lab: 'VTP|VTP', g: function (s) { return s.vtp || '—'; },
    tree: { id: 'vtp', lv: [['state', 'राज्य|State'], ['vtp', 'VTP|VTP'], ['district', 'ज़िला|District'], ['school', 'स्कूल|School'], ['class', 'कक्षा|Class']], f: [null, function (s) { return s.vtp || '—'; }, function (s) { return s.district || '—'; }, function (s) { return s.udise; }], nm: [null, null, null, function (r) { return r[0].school; }], sub: [null, null, null, function (r) { return r[0].udise + ' · ' + r[0].block; }] } },
  jrw: { key: 'jr', lab: 'जॉब रोल|Job role', g: function (s) { return s.jrName || s.jr; },
    tree: { id: 'jr', lv: [['state', 'राज्य|State'], ['jr', 'जॉब रोल|Job role'], ['grade', 'कक्षा स्तर|Grade'], ['district', 'ज़िला|District'], ['class', 'कक्षा|Class']], f: [null, function (s) { return s.jrName || s.jr; }, function (s) { return L('कक्षा ', 'Class ') + s.cls; }, function (s) { return s.district || '—'; }], nm: [null, null, null, null], sub: [null, function (r) { return r[0].sector + ' · ' + r[0].jr; }, null, null] } },
  secw: { key: 'sector', lab: 'सेक्टर|Sector', g: function (s) { return s.sector || '—'; },
    tree: { id: 'sector', lv: [['state', 'राज्य|State'], ['sector', 'सेक्टर|Sector'], ['jr', 'जॉब रोल|Job role'], ['district', 'ज़िला|District'], ['class', 'कक्षा|Class']], f: [null, function (s) { return s.sector || '—'; }, function (s) { return s.jrName || s.jr; }, function (s) { return s.district || '—'; }], nm: [null, null, null, null], sub: [null, null, null, null] } }
};
function dimPage(c, D) {
  var S = SEC(), a = agg(S), ax = aggPast(S), g = groupBy(S, D.g), keys = Object.keys(g).sort(function (x, y) { return agg(g[y]).n - agg(g[x]).n; }), w = A.data.meta.pastWin || {}, T = A.data.meta.today || '';
  var showFill = w.open && T >= String(w.open) && T <= String(w.close || '9999') || S.some(function (s) { return s.past && s.past.months; });
  c.innerHTML = '<div class="kpis">' +
    kpi(keys.length, LL(D.lab), a.n + L(' कक्षाएँ', ' classes')) +
    kpi(a.cov + '%', L('पाठ्यक्रम कवरेज', 'Course coverage'), L('पिछला रिकॉर्ड ', 'past record ') + ax.pastCov + '% · ' + L('सत्र बीता ', 'term gone ') + a.el + '%', 'teal', 'past', a.cov, a.el) +
    kpi(a.pace === null ? '—' : a.pace + '%', 'Pace', statusPill(a.status), a.status === 'ok' ? 'teal' : a.status === 'slow' ? 'gold' : 'red', 'pace') +
    kpi('✅ ' + ax.finOk, L('सत्र-अंत तक पूरा होगा', 'Will finish by term end'), Math.round(pct(ax.finOk, a.n)) + '% ' + L('कक्षाएँ', 'of classes'), 'teal', 'finish', pct(ax.finOk, a.n)) +
    kpi('🔴 ' + ax.finNo, L('पूरा नहीं होगा', 'Won\'t finish'), L('कुल कमी ', 'total short ') + ax.short + L(' घं.', ' h'), 'red', 'finish') +
    kpi(a.thU + '/' + a.thP, L('थ्योरी घं. (पढ़ाए/तय)', 'Theory h (done/plan)'), Math.round(pct(a.thU, a.thP)) + '%', '', null, pct(a.thU, a.thP)) +
    kpi(a.prU + '/' + a.prP, L('प्रैक्टिकल घं. (पढ़ाए/तय)', 'Practical h (done/plan)'), Math.round(pct(a.prU, a.prP)) + '%', 'gold', null, pct(a.prU, a.prP)) +
    kpi(a.v + a.c + ' / ' + a.loTotal, L('LO पूर्ण', 'LOs complete'), L('जारी ', 'going ') + (a.g + a.s) + ' · ' + L('शुरू नहीं ', 'not started ') + a.nn, 'purple', 'lostatus', pct(a.v + a.c, a.loTotal)) +
    (showFill ? kpi(ax.fillFull + ' / ' + a.n, L('पिछला रिकॉर्ड पूरा भरा', 'Past record complete'), L('अधूरा ', 'partial ') + ax.fillPart + ' · ' + L('नहीं ', 'none ') + ax.fillNone, ax.fillNone ? 'red' : 'teal', 'pastfill', pct(ax.fillFull, a.n)) : '') + '</div>' +
    '<div class="grid g2" style="margin-bottom:14px">' + card('dCov', L('कवरेज – पिछला रिकॉर्ड + ऐप', 'Coverage – past record + app') + ' · ' + esc(LL(D.lab)), 'past') + card('dFin', L('सत्र-अंत तक पूरा होगा? (कक्षाएँ)', 'Will finish by term end? (classes)'), 'finish') + '</div>' +
    '<div class="grid g2" style="margin-bottom:14px">' + card('dLo', L('LO स्थिति', 'LO status') + ' · ' + esc(LL(D.lab)), 'lostatus') + card('dTp', L('थ्योरी बनाम प्रैक्टिकल (% निर्धारित घंटे)', 'Theory vs practical (% of planned hours)'), 'thpr') + '</div>' +
    card('dMon', L('महीने-वार प्रगति (घंटे-आधारित कवरेज)', 'Monthly progress (hours-based coverage)'), 'monthly') +
    (D.key === 'jr' ? card('dLoW', L('LO-वार स्थिति – जॉब रोल', 'LO-wise status – job role'), 'lowise') : '') +
    card('dRank', L('रैंकिंग', 'Ranking') + ' – ' + esc(LL(D.lab)), 'ranking') +
    card('dWk', L('साप्ताहिक रुझान (ऐप की एंट्री से)', 'Weekly trend (from app entries)'), 'trend', '<div class="chips" id="wkSel">' + [['h', L('घंटे', 'Hours')], ['n', L('सत्र', 'Sessions')], ['a', L('उपस्थिति %', 'Attendance %')]].map(function (x) { return '<button class="chip' + ((A.sub.wk || 'h') === x[0] ? ' on' : '') + '" data-wk="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>') +
    '<div class="grid g2" style="margin-bottom:14px">' + card('pNo', L('शेष: एंट्री नहीं / छूटे दिन', 'Pending: no entry / missed days'), 'checkin') + card('pBehind', L('शेष: बहुत पीछे कक्षाएँ', 'Pending: classes far behind'), 'pace') +
    card('pVer', L('शेष: सत्यापन बाकी LO', 'Pending: LOs awaiting verification'), 'lostatus', '', 'span2') + '</div>' +
    card('dTree', L('स्तर-वार तालिका', 'Level table') + ' – ' + D.tree.lv.slice(1).map(function (l) { return LL(l[1]); }).join(' → '), 'dimtree') +
    (showFill ? card('dFill', L('पिछला रिकॉर्ड – भरने की स्थिति', 'Past record – filling status'), 'pastfill') : '');
  var top = keys.slice(0, 25), lab = top.map(function (k) { return k.length > 28 ? k.slice(0, 27) + '…' : k; }), ag = {}; top.forEach(function (k) { ag[k] = agg(g[k]); ag[k].x = aggPast(g[k]); });
  var ht = Math.max(220, top.length * 26 + 60) + 'px';
  chart(body('dCov'), 'dcov' + D.key, { type: 'bar', data: { labels: lab, datasets: [{ label: L('पिछला रिकॉर्ड', 'Past record'), data: top.map(function (k) { return Math.min(ag[k].x.pastCov, ag[k].cov); }), backgroundColor: COL.primary }, { label: L('ऐप से', 'From app'), data: top.map(function (k) { return Math.max(0, ag[k].cov - ag[k].x.pastCov); }), backgroundColor: COL.teal }] }, options: { indexAxis: 'y', scales: { x: { stacked: true, max: 100 }, y: { stacked: true } } } });
  body('dCov').firstChild.style.height = ht;
  chart(body('dFin'), 'dfin' + D.key, { type: 'bar', data: { labels: lab, datasets: [{ label: '✅ ' + L('पूरा होगा', 'Will finish'), data: top.map(function (k) { return ag[k].x.finOk; }), backgroundColor: COL.teal }, { label: '🔴 ' + L('नहीं होगा', 'Won\'t finish'), data: top.map(function (k) { return ag[k].x.finNo; }), backgroundColor: COL.red }] }, options: { indexAxis: 'y', scales: { x: { stacked: true }, y: { stacked: true } } } });
  body('dFin').firstChild.style.height = ht;
  chart(body('dLo'), 'dlo' + D.key, { type: 'bar', data: { labels: lab, datasets: [['v', COL.teal], ['c', COL.gold], ['g', COL.powder], ['s', '#c9b3d8'], ['nn', '#e3e3de']].map(function (x) { return { label: LL(LV[x[0] === 'nn' ? 'n' : x[0]]), data: top.map(function (k) { return ag[k][x[0]]; }), backgroundColor: x[1] }; }) }, options: { indexAxis: 'y', scales: { x: { stacked: true }, y: { stacked: true } } } });
  body('dLo').firstChild.style.height = ht;
  chart(body('dTp'), 'dtp' + D.key, { type: 'bar', data: { labels: lab, datasets: [{ label: L('थ्योरी %', 'Theory %'), data: top.map(function (k) { return Math.round(pct(ag[k].thU, ag[k].thP)); }), backgroundColor: COL.primary }, { label: L('प्रैक्टिकल %', 'Practical %'), data: top.map(function (k) { return Math.round(pct(ag[k].prU, ag[k].prP)); }), backgroundColor: COL.teal }] }, options: { indexAxis: 'y', scales: { x: { beginAtZero: true, max: 100 } } } });
  body('dTp').firstChild.style.height = ht;
  // monthly progress: weighted by planned hours, carrying each class's last value forward
  var months = []; S.forEach(function (s) { (s.monthly || []).forEach(function (m) { if (months.indexOf(m.m) < 0) months.push(m.m); }); }); months.sort();
  var line = function (list) { return months.map(function (m) { var num = 0, den = 0; list.forEach(function (s) { var v = 0; (s.monthly || []).forEach(function (x) { if (x.m <= m) v = x.cov; }); num += v * (s.P || 0); den += s.P || 0; }); return den ? Math.round(num / den) : 0; }); };
  var palette = [COL.primary, COL.teal, COL.gold, COL.red, COL.purple, COL.powder, '#7a9a3a', '#c26b2c'], lk = keys.slice(0, 8);
  if (months.length) chart(body('dMon'), 'dmon' + D.key, { type: 'line', data: { labels: months.map(function (m) { return m.slice(5, 7) + '/' + m.slice(2, 4); }), datasets: [{ label: L('सभी', 'All'), data: line(S), borderColor: '#333', borderDash: [5, 4], fill: false }].concat(lk.map(function (k, i) { return { label: k.length > 24 ? k.slice(0, 23) + '…' : k, data: line(g[k]), borderColor: palette[i % palette.length], fill: false, tension: .2 }; })) }, options: { scales: { y: { beginAtZero: true, max: 100 } } } });
  else body('dMon').innerHTML = '<p class="small muted">' + L('अभी कोई डेटा नहीं', 'No data yet') + '</p>';
  if (D.key === 'jr') loWise(body('dLoW'), S);
  rankTable(body('dRank'), 'rk' + D.key, S, D);
  weekTrend(body('dWk'), S, D, g, keys);
  $$('[data-wk]', c).forEach(function (b) { b.onclick = function () { A.sub.wk = b.dataset.wk; $$('[data-wk]', c).forEach(function (x) { x.classList.toggle('on', x === b); }); weekTrend(body('dWk'), S, D, g, keys); }; });
  pendingLists(S, D);
  treeTable(body('dTree'), S, D.tree);
  if (showFill) fillTable(body('dFill'), S, D);
  bindInfo(c);
}
PAGE_FN.vtpw = function (c) { dimPage(c, DIMS.vtpw); };
PAGE_FN.jrw = function (c) { dimPage(c, DIMS.jrw); };
PAGE_FN.secw = function (c) { dimPage(c, DIMS.secw); };
/* LO-wise status of one job role + grade across its classes */
function loWise(host, S) {
  var jrs = {}; S.forEach(function (s) { jrs[s.jr + '|' + s.cls] = s.jrName + ' · ' + L('कक्षा ', 'Class ') + s.cls; });
  var ks = Object.keys(jrs).sort(function (a, b) { return jrs[a].localeCompare(jrs[b]); }), sel = A.sub.loJr && jrs[A.sub.loJr] ? A.sub.loJr : ks[0];
  if (!sel) { host.innerHTML = '<p class="small muted">' + L('कोई कक्षा नहीं', 'No classes') + '</p>'; return; }
  var p = sel.split('|'), secs = S.filter(function (s) { return s.jr === p[0] && String(s.cls) === p[1]; }), ids = secSet(secs), per = {}, n = secs.length;
  A.data.lo.forEach(function (r) { if (!ids[r[0]]) return; var x = per[r[1]] = per[r[1]] || { d: 0, g: 0, n: 0, th: 0, pr: 0, k: 0 }, l = A.data.los[r[1]]; if (!l) return; x.k++;
    if (r[2] === 'v' || r[2] === 'c') x.d++; else if (r[2] === 'g' || r[2] === 's') x.g++; else x.n++;
    x.th += l[7] > 0.05 ? Math.min(1, (r[6] || 0) / l[7]) : 0; x.pr += l[8] > 0.05 ? Math.min(1, (r[7] || 0) / l[8]) : 0; });
  var rows = Object.keys(per).map(function (id) { var x = per[id], l = A.data.los[id]; return { id: id, unit: l[0] + '-' + l[1] + ' ' + l[2], u: l[0] + String(100 + Number(l[1])), no: Number(l[3]) || 0, name: loShortName(id) + ' ' + (LANG === 'hi' && l[5] ? l[5] : l[4]), d: Math.round(pct(x.d, x.k)), g: Math.round(pct(x.g, x.k)), nn: Math.round(pct(x.n, x.k)), th: l[7] > 0.05 ? Math.round(x.th / x.k * 100) : null, pr: l[8] > 0.05 ? Math.round(x.pr / x.k * 100) : null, plan: l[6] }; })
    .sort(function (a, b) { return a.u === b.u ? a.no - b.no : a.u < b.u ? -1 : 1; });
  host.innerHTML = '<div class="tools" style="margin-bottom:8px"><select id="loJr">' + ks.map(function (k) { return opt(k, jrs[k], sel); }).join('') + '</select><span class="tiny muted">' + n + L(' कक्षाएँ', ' classes') + '</span></div><div id="loWt"></div>';
  $('#loJr', host).onchange = function () { A.sub.loJr = this.value; loWise(host, S); };
  table($('#loWt', host), 'lowise', [
    { l: L('इकाई', 'Unit'), v: function (r) { return r.unit; } },
    { l: 'LO', v: function (r) { return r.name; }, h: function (r) { return '<span class="small">' + esc(r.name) + '</span>'; } },
    { l: L('तय घं.', 'Plan h'), num: 1, v: function (r) { return r.plan; } },
    { l: L('% कक्षाओं में पूरा', '% classes complete'), num: 1, v: function (r) { return r.d; }, h: function (r) { return r.d + '%<div class="bar"><i style="width:' + r.d + '%"></i></div>'; } },
    { l: L('% जारी/शुरू', '% going/started'), num: 1, v: function (r) { return r.g; } },
    { l: L('% शुरू नहीं', '% not started'), num: 1, v: function (r) { return r.nn; }, h: function (r) { return r.nn >= 80 ? '<span class="flag">' + r.nn + '%</span>' : r.nn + '%'; } },
    { l: L('थ्योरी % (औसत)', 'Theory % (avg)'), num: 1, v: function (r) { return r.th; }, h: function (r) { return r.th === null ? '—' : r.th + '%'; } },
    { l: L('प्रैक्टिकल % (औसत)', 'Practical % (avg)'), num: 1, v: function (r) { return r.pr; }, h: function (r) { return r.pr === null ? '—' : r.pr + '%'; } }
  ], rows, { limit: 200, search: true });
}
/* past-record filling status per group + VTs still pending */
function fillTable(host, S, D) {
  var tot = pastTotal(), g = groupBy(S, D.g), rows = Object.keys(g).map(function (k) { var x = aggPast(g[k]); return { k: k, n: g[k].length, full: x.fillFull, part: x.fillPart, none: x.fillNone, held: g[k].filter(function (s) { return s.pastStale; }).length, pc: Math.round(pct(x.fillFull, g[k].length)) }; });
  var pend = S.filter(function (s) { return !s.past || s.past.months < tot || s.pastStale; });
  host.innerHTML = '<div id="fT1"></div><h3 class="small" style="margin:12px 0 6px">' + L('बाकी कक्षाएँ (VT से संपर्क करें)', 'Classes pending (follow up with VTs)') + ' – ' + pend.length + '</h3><div id="fT2"></div>';
  table($('#fT1', host), 'fill' + D.key, [{ l: LL(D.lab), v: function (r) { return r.k; } }, { l: L('कक्षाएँ', 'Classes'), num: 1, v: function (r) { return r.n; } }, { l: L('पूरा', 'Complete'), num: 1, v: function (r) { return r.full; } }, { l: L('अधूरा', 'Partial'), num: 1, v: function (r) { return r.part; } }, { l: L('नहीं', 'None'), num: 1, v: function (r) { return r.none; } }, { l: L('⚠ दोबारा भरना बाकी', '⚠ To update'), num: 1, v: function (r) { return r.held; } }, { l: '%', num: 1, v: function (r) { return r.pc; }, h: function (r) { return r.pc + '%<div class="bar"><i style="width:' + r.pc + '%"></i></div>'; } }], rows, { sort: 6, dir: 1, search: false });
  table($('#fT2', host), 'fillp' + D.key, [{ l: 'VT', v: function (s) { return s.vtName + ' ' + s.vt; }, h: function (s) { var v = vtOf(s); return esc(s.vtName) + '<div class="tiny muted">' + esc(s.vt) + (v.mobile ? ' · 📞 ' + esc(v.mobile) : '') + '</div>'; } }, { l: L('स्कूल', 'School'), v: function (s) { return s.school + ' · ' + s.district; } }, { l: 'VTP', v: function (s) { return s.vtp; } }, { l: L('कक्षा', 'Class'), v: function (s) { return s.secLabel; } }, { l: L('महीने भरे', 'Months filled'), num: 1, v: function (s) { return s.past ? s.past.months : 0; }, h: function (s) { return (s.past ? s.past.months : 0) + ' / ' + tot + (s.pastStale ? ' <span class="flag">⚠ ' + s.pastStale + L(' दोबारा भरें', ' to update') + '</span>' : ''); } }], pend, { sort: 4, dir: 1, limit: 50 });
}

/* ranking of the groups of a page (VTP / job role / sector) – moved here from the old Ranking page */
function rankTable(host, id, S, D) {
  var g = groupBy(S, D.g), rows = Object.keys(g).map(function (k) { var a = agg(g[k]); a.key = k; a.x = aggPast(g[k]); return a; }), byCov = rows.slice().sort(function (x, y) { return y.cov - x.cov; });
  table(host, id, [
    { l: '#', num: 1, v: function (r) { return byCov.indexOf(r) + 1; } },
    { l: esc(LL(D.lab)), v: function (r) { return r.key; } },
    { l: L('कक्षाएँ', 'Classes'), num: 1, v: function (r) { return r.n; } },
    { l: L('कवरेज', 'Coverage'), num: 1, v: function (r) { return r.cov; }, h: function (r) { return r.cov + '%' + (r.x.pastCov ? ' <span class="tiny muted">(' + L('पिछला ', 'past ') + r.x.pastCov + '%)</span>' : '') + covBar(r.cov, r.x.pastCov, r.el); } },
    { l: L('सत्र-अंत ✅/🔴', 'Term end ✅/🔴'), v: function (r) { return r.x.finOk + '/' + r.x.finNo; }, h: function (r) { return '✅ ' + r.x.finOk + ' · 🔴 ' + r.x.finNo + (r.x.short ? '<div class="tiny muted">−' + r.x.short + L(' घं.', ' h') + '</div>' : ''); } },
    { l: 'Pace', num: 1, v: function (r) { return r.pace; }, h: function (r) { return statusPill(r.status) + ' ' + pctTxt(r.pace); } },
    { l: '🟢/🟡/🔴', v: function (r) { return r.st.ok + '/' + r.st.slow + '/' + r.st.behind; } },
    { l: L('LO पूर्ण', 'LO complete'), num: 1, v: function (r) { return Math.round(pct(r.v + r.c, r.loTotal)); }, h: function (r) { return (r.v + r.c) + '/' + r.loTotal; } },
    { l: L('प्रै. हिस्सा', 'Pr share'), num: 1, v: function (r) { return r.prShare; }, h: function (r) { return pctTxt(r.prShare); } },
    { l: L('उपस्थिति', 'Att.'), num: 1, v: function (r) { return r.att; }, h: function (r) { return pctTxt(r.att); } },
    { l: L('उपचारात्मक', 'Remedial'), num: 1, v: function (r) { return r.remS; }, h: function (r) { return r.remS + ' / ' + r.remN; } }
  ], rows, { sort: 3 });
}
/* weekly hours / sessions / attendance per group (top 8 + all), from app entries */
function weekTrend(host, S, D, g, keys) {
  var ss = secSet(S), grpOf = {}; S.forEach(function (s) { grpOf[s.id] = D.g(s); });
  var W = {}, wks = {};
  A.data.weeks.forEach(function (r) { if (!ss[r[0]]) return; wks[r[1]] = 1; [grpOf[r[0]], '*'].forEach(function (k) { var w = (W[k] = W[k] || {})[r[1]] = (W[k] || {})[r[1]] || { h: 0, n: 0, p: 0, e: 0 }; w.h += r[3] + r[4] + r[5]; w.n += r[6]; w.p += r[7]; w.e += r[8]; }); });
  var wk = Object.keys(wks).sort().slice(-20), mode = A.sub.wk || 'h', top = keys.slice(0, 8), pal = [COL.primary, COL.teal, COL.gold, COL.red, COL.purple, COL.powder, '#7a9a3a', '#c26b2c'];
  if (!wk.length) { host.innerHTML = '<p class="small muted">' + L('अभी ऐप की कोई एंट्री नहीं', 'No app entries yet') + '</p>'; return; }
  var val = function (k, w) { var x = (W[k] || {})[w]; if (!x) return mode === 'a' ? null : 0; return mode === 'h' ? r1(x.h) : mode === 'n' ? x.n : (x.e ? Math.round(x.p / x.e * 100) : null); };
  var ds = [{ label: L('सभी', 'All'), data: wk.map(function (w) { return val('*', w); }), borderColor: '#333', borderDash: [5, 4], fill: false }].concat(top.map(function (k, i) { return { label: k.length > 24 ? k.slice(0, 23) + '…' : k, data: wk.map(function (w) { return val(k, w); }), borderColor: pal[i % pal.length], fill: false, tension: .2, spanGaps: true }; }));
  if (mode === 'h') { var plan = function (list) { return r1(sum(list, function (s) { return s.weekPlan; })); }; ds.push({ label: L('तय घंटे (सभी)', 'Planned hours (all)'), data: wk.map(function () { return plan(S); }), borderColor: COL.red, borderDash: [2, 3], pointRadius: 0, fill: false }); }
  chart(host, 'wk' + D.key, { type: 'line', data: { labels: wk.map(fmtD), datasets: ds }, options: { scales: { y: mode === 'a' ? { min: 0, max: 100 } : { beginAtZero: true } } } });
}
/* pending lists with the page's group as a column – moved here from the old Ranking page */
function pendingLists(S, D) {
  var ss = secSet(S), gcol = { l: esc(LL(D.lab)), v: function (x) { return x._g; } };
  var vg = {}; S.forEach(function (s) { var k = String(s.vt).toLowerCase(); (vg[k] = vg[k] || {})[D.g(s)] = 1; });
  var V = VTS().filter(function (v) { return (v.noEntry || v.missDays) && vg[String(v.vt).toLowerCase()]; }).map(function (v) { v._g = Object.keys(vg[String(v.vt).toLowerCase()]).join(', '); return v; });
  table(body('pNo'), 'pNo' + D.key, [gcol, { l: 'VT', v: function (v) { return v.name + ' ' + v.vt; }, h: function (v) { return esc(v.name) + '<div class="tiny muted">' + esc(v.vt) + ' · ' + esc(v.school) + '</div>'; } }, { l: L('ज़िला', 'District'), v: function (v) { return v.district; } },
    { l: L('छूटे दिन (7)', 'Missed (7)'), num: 1, v: function (v) { return v.missDays; } }, { l: L('अंतिम एंट्री', 'Last entry'), v: function (v) { return v.lastEntry; }, h: function (v) { return (v.noEntry ? '<span class="flag">' : '') + fmtD(v.lastEntry) + (v.noEntry ? '</span>' : ''); } }, { l: L('मोबाइल', 'Mobile'), v: function (v) { return v.mobile; } }], V, { sort: 3, search: true });
  var B = S.filter(function (s) { return s.status === 'behind'; }).map(function (s) { s._g = D.g(s); return s; });
  table(body('pBehind'), 'pBehind' + D.key, [gcol, { l: L('कक्षा', 'Class'), v: function (s) { return s.school + ' · ' + s.secLabel; } }, { l: 'VT', v: function (s) { return s.vtName; } }, { l: 'Pace', num: 1, v: function (s) { return s.pace; }, h: function (s) { return statusPill(s.status) + ' ' + pctTxt(s.pace); } }, { l: L('कवरेज', 'Cov.'), num: 1, v: function (s) { return s.cov; }, h: function (s) { return s.cov + '%'; } }, { l: L('सत्र-अंत', 'Term end'), v: function (s) { return s.finish && !s.finish.ok ? -s.finish.short : 0; }, h: function (s) { return s.finish ? (s.finish.ok ? '✅' : '🔴 −' + s.finish.short + L(' घं.', ' h')) : '—'; } }], B, { sort: 3, dir: 1, search: true });
  var P = A.data.lo.filter(function (r) { return ss[r[0]] && r[2] === 'c'; }).map(function (r) { r._g = D.g(ss[r[0]]); return r; });
  table(body('pVer'), 'pVer' + D.key, [gcol, { l: L('कक्षा', 'Class'), v: function (r) { var s = ss[r[0]]; return s.school + ' · ' + s.secLabel; } }, { l: 'VT', v: function (r) { return ss[r[0]].vtName; } }, { l: 'LO', v: function (r) { return loName(r[1]); } }, { l: L('घंटे', 'Hours'), v: function (r) { return r[3] + '/' + A.data.los[r[1]][6]; } }, { l: L('कमी', 'Missing'), v: function (r) { return whyText(r[5]); } }, { l: L('अंतिम', 'Last'), v: function (r) { return r[9]; }, h: function (r) { return fmtD(r[9]); } }], P, { sort: 6 });
}
