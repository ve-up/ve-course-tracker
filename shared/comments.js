/* VE Course Tracker v2.0 – comments to VTs (shared by the Admin app and the Dashboard).
 * Admin + State write to one VT or to all VTs of a district / VTP / job role; each VT gets its own thread.
 * Status: Open (VT's reply due) → Replied → Closed (by the author or Super Admin). Overdue = Open and no VT reply for N days.
 * Needs the host page's api(), modal(), closeModal(), toast(), esc(), L(), $ and $$. */
var CM = (function () {
  var st = { list: [], vts: [], canWrite: false, me: '', super: false, overdue: 3, f: 'all', q: '' };
  function fmt(iso) { if (!iso) return '—'; var d = new Date(iso); return isNaN(d) ? iso : d.toLocaleString(L('hi-IN', 'en-IN'), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function status(c) {
    if (c.status !== 'Open') return c.status;
    var last = (c.msgs || []).filter(function (m) { return m.role !== 'VT'; }).map(function (m) { return m.at; }).sort().pop() || c.created;
    return Date.now() - new Date(last).getTime() > st.overdue * 864e5 ? 'Overdue' : 'Open';
  }
  var ST = { Open: 'खुली – VT का जवाब बाकी|Open – VT reply due', Overdue: 'समय निकल गया|Overdue', Replied: 'VT ने जवाब दिया|VT replied', Closed: 'बंद|Closed' };
  function stTxt(s) { var p = (ST[s] || s).split('|'); return L(p[0], p[1] || p[0]); }
  function pill(s) { var col = { Open: '#fbecd0;color:#8a5a0b', Overdue: '#f4d9db;color:#7e1b1e', Replied: '#dfe6fb;color:#1d3256', Closed: '#d6efec;color:#11605d' }[s] || '#eee'; return '<span style="display:inline-block;padding:1px 8px;border-radius:10px;font-size:.72rem;font-weight:700;background:' + col + '">' + esc(stTxt(s)) + '</span>'; }
  function load() {
    return Promise.all([api('cmList'), api('cmTargets')]).then(function (r) {
      if (!r[0].ok) throw new Error(r[0].error || 'error');
      st.list = r[0].comments || []; st.canWrite = r[0].canWrite; st.me = r[0].me; st.super = r[0].super; st.overdue = r[0].overdueDays || 3; st.vts = (r[1] && r[1].vts) || [];
    });
  }
  function render(host) {
    host.innerHTML = '<div class="card"><p class="small muted">' + L('लोड हो रहा है…', 'Loading…') + '</p></div>';
    load().then(function () { draw(host); }, function (e) { host.innerHTML = '<div class="card alert err">' + esc(e.message) + '</div>'; });
  }
  function draw(host) {
    var cnt = { all: st.list.length, Open: 0, Overdue: 0, Replied: 0, Closed: 0 };
    st.list.forEach(function (c) { cnt[status(c)]++; });
    var q = st.q.toLowerCase(), list = st.list.filter(function (c) { var s = status(c); return (st.f === 'all' || s === st.f) && (!q || [c.vt, c.vtName, c.district, c.vtp, c.text, c.fromName].join(' ').toLowerCase().indexOf(q) >= 0); });
    host.innerHTML = '<div class="card"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      (st.canWrite ? '<button class="btn teal" id="cmNew">＋ ' + L('नई टिप्पणी', 'New comment') + '</button>' : '<span class="small muted">' + L('आप टिप्पणियाँ पढ़ सकते हैं; लिखना Admin / राज्य स्तर से होता है।', 'You can read comments; Admin / State write them.') + '</span>') +
      '<span style="flex:1"></span><input id="cmQ" placeholder="🔍 ' + L('खोजें…', 'Search…') + '" value="' + esc(st.q) + '" style="max-width:220px"><button class="btn ghost sm" id="cmCsv">⬇ CSV</button><button class="btn ghost sm" id="cmRe">↻</button></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">' + ['all', 'Open', 'Overdue', 'Replied', 'Closed'].map(function (k) { return '<button class="chip' + (st.f === k ? ' on' : '') + '" data-cf="' + k + '">' + (k === 'all' ? L('सभी', 'All') : esc(stTxt(k))) + ' (' + cnt[k] + ')</button>'; }).join('') + '</div></div>' +
      '<div style="margin-top:12px">' + (list.length ? list.map(function (c) {
        var s = status(c), last = (c.msgs || [])[(c.msgs || []).length - 1] || {};
        return '<div class="card cmrow" data-cid="' + esc(c.id) + '" style="margin-bottom:8px;cursor:pointer;border-left:4px solid ' + (s === 'Overdue' ? '#A8323A' : s === 'Closed' ? '#1E8481' : s === 'Replied' ? '#8fa3d6' : '#E7A740') + '">' +
          '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>' + esc(c.vtName || c.vt) + '</b><span class="small muted">' + esc(c.vt) + ' · ' + esc(c.district) + ' · ' + esc(c.vtp) + '</span><span style="flex:1"></span>' + pill(s) + '</div>' +
          '<div class="small" style="margin-top:4px">' + esc(String(c.text).slice(0, 180)) + '</div>' +
          '<div class="tiny muted" style="margin-top:4px">' + L('लिखा: ', 'By: ') + esc(c.fromName || c.from) + ' (' + esc(c.fromRole) + ') · ' + fmt(c.created) + ' · ' + (c.msgs || []).length + L(' संदेश', ' messages') + ' · ' + L('अंतिम: ', 'last: ') + esc(last.role === 'VT' ? 'VT' : last.name || '') + ' ' + fmt(last.at) + (c.batch ? ' · ' + L('समूह ', 'group ') + esc(c.batch) : '') + '</div></div>';
      }).join('') : '<div class="card empty">' + L('कोई टिप्पणी नहीं', 'No comments') + '</div>') + '</div>';
    $$('[data-cf]', host).forEach(function (b) { b.onclick = function () { st.f = b.dataset.cf; draw(host); }; });
    $('#cmQ', host).oninput = function () { st.q = this.value; var p = this.selectionStart; draw(host); var i = $('#cmQ', host); i.focus(); i.setSelectionRange(p, p); };
    $('#cmRe', host).onclick = function () { render(host); };
    $('#cmCsv', host).onclick = function () { csv(list); };
    var nb = $('#cmNew', host); if (nb) nb.onclick = function () { compose(host); };
    $$('[data-cid]', host).forEach(function (r) { r.onclick = function () { thread(host, r.dataset.cid); }; });
  }
  function csv(list) {
    var rows = [['Comment ID', 'Group', 'VT', 'VT name', 'District', 'VTP', 'From', 'Role', 'Status', 'Created', 'Last update', 'Messages']];
    list.forEach(function (c) { rows.push([c.id, c.batch, c.vt, c.vtName, c.district, c.vtp, c.fromName || c.from, c.fromRole, stTxt(status(c)), c.created, c.updated, (c.msgs || []).map(function (m) { return '[' + m.at + ' ' + (m.role === 'VT' ? 'VT' : m.name) + (m.action && m.action !== 'reply' && m.action !== 'created' ? ' ' + m.action : '') + '] ' + m.text; }).join(' || ')]); });
    var t = '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v === undefined || v === null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = 'VCT_comments_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  }
  function compose(host) {
    var mode = 'one', pick = {}, groups = { district: {}, vtp: {}, jr: {} };
    st.vts.forEach(function (v) { groups.district[v.district || '—'] = 1; groups.vtp[v.vtp || '—'] = 1; (v.jr || []).forEach(function (j) { groups.jr[j] = 1; }); });
    modal('<h2>💬 ' + L('नई टिप्पणी', 'New comment') + '</h2><label>' + L('किसे भेजें', 'Send to') + '</label><div class="chips" id="cmMode">' +
      [['one', 'एक या कुछ VT|One or some VTs'], ['district', 'ज़िले के सभी VT|All VTs of a district'], ['vtp', 'VTP के सभी VT|All VTs of a VTP'], ['jr', 'जॉब रोल के सभी VT|All VTs of a job role']].map(function (m) { var p = m[1].split('|'); return '<button class="chip' + (m[0] === mode ? ' on' : '') + '" data-m="' + m[0] + '">' + esc(L(p[0], p[1])) + '</button>'; }).join('') + '</div>' +
      '<div id="cmPick" style="margin-top:8px"></div><p class="small" id="cmCount"></p><label>' + L('टिप्पणी', 'Comment') + '</label><textarea id="cmText" maxlength="1500" placeholder="' + L('VT को साफ़ बताएँ कि क्या करना है…', 'Tell the VT clearly what to do…') + '"></textarea>' +
      '<p class="tiny muted">' + L('हर VT को अलग टिप्पणी मिलती है; वह ऐप के होम पर दिखेगी और VT वहीं जवाब देगा। ' + st.overdue + ' दिन में जवाब न आए तो "समय निकल गया"।', 'Each VT gets a separate thread on the app home and replies there. No reply in ' + st.overdue + ' days = overdue.') + '</p>' +
      '<div class="btns"><button class="btn ghost" id="cmX">' + L('रद्द करें', 'Cancel') + '</button><button class="btn teal" id="cmGo">' + L('भेजें', 'Send') + '</button></div>', function (b) {
      function targets() {
        if (mode === 'one') return Object.keys(pick);
        var val = ($('#cmGrp', b) || {}).value; if (!val) return [];
        return st.vts.filter(function (v) { return mode === 'jr' ? (v.jr || []).indexOf(val) >= 0 : (v[mode] || '—') === val; }).map(function (v) { return v.vt; });
      }
      function count() { var n = targets().length; $('#cmCount', b).innerHTML = '<b>' + n + '</b> ' + L('VT को जाएगी', 'VT(s) will receive it'); }
      function drawPick() {
        if (mode === 'one') {
          $('#cmPick', b).innerHTML = '<input id="cmVq" placeholder="🔍 ' + L('VT / स्कूल / ज़िला खोजें', 'Search VT / school / district') + '"><div id="cmVl" style="max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:8px;margin-top:6px"></div>';
          var drawL = function () {
            var q = $('#cmVq', b).value.toLowerCase();
            $('#cmVl', b).innerHTML = st.vts.filter(function (v) { return !q || [v.vt, v.name, v.school, v.district, v.vtp].join(' ').toLowerCase().indexOf(q) >= 0; }).map(function (v) {
              return '<label style="display:flex;gap:8px;align-items:center;padding:6px 8px;border-bottom:1px solid #f0efea;font-weight:400;margin:0"><input type="checkbox" data-v="' + esc(v.vt) + '"' + (pick[v.vt] ? ' checked' : '') + ' style="width:auto;min-height:0"><span class="small"><b>' + esc(v.name || v.vt) + '</b> · ' + esc(v.vt) + '<br><span class="tiny muted">' + esc(v.school) + ' · ' + esc(v.district) + ' · ' + esc(v.vtp) + '</span></span></label>';
            }).join('') || '<p class="small muted" style="padding:8px">' + L('कोई VT नहीं', 'No VTs') + '</p>';
            $$('[data-v]', b).forEach(function (c) { c.onchange = function () { if (c.checked) pick[c.dataset.v] = 1; else delete pick[c.dataset.v]; count(); }; });
          };
          $('#cmVq', b).oninput = drawL; drawL();
        } else {
          var ks = Object.keys(groups[mode]).sort();
          $('#cmPick', b).innerHTML = '<select id="cmGrp"><option value="">— ' + L('चुनें', 'Select') + ' —</option>' + ks.map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</select>';
          $('#cmGrp', b).onchange = count;
        }
        count();
      }
      $$('#cmMode [data-m]', b).forEach(function (c) { c.onclick = function () { mode = c.dataset.m; $$('#cmMode [data-m]', b).forEach(function (x) { x.classList.toggle('on', x === c); }); drawPick(); }; });
      drawPick();
      $('#cmX', b).onclick = closeModal;
      $('#cmGo', b).onclick = function () {
        var to = targets(), text = $('#cmText', b).value.trim();
        if (!to.length) return toast(L('कम से कम एक VT चुनें', 'Choose at least one VT')); if (text.length < 5) return toast(L('टिप्पणी लिखें (कम से कम 5 अक्षर)', 'Write the comment (min 5 characters)'));
        var btn = this; btn.disabled = true;
        api('cmSend', { vts: to, text: text }).then(function (r) { btn.disabled = false; if (!r.ok) return toast(r.error === 'forbidden' ? L('आपको लिखने की अनुमति नहीं', 'Not allowed') : r.error); closeModal(); toast(L('भेजी गई ✓ ', 'Sent ✓ ') + r.sent + ' VT'); render(host); });
      };
    });
  }
  function thread(host, id) {
    var c = st.list.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    var s = status(c), canClose = st.canWrite && (c.from === st.me || st.super);
    modal('<h2>💬 ' + esc(c.vtName || c.vt) + ' <span class="small muted">' + esc(c.vt) + '</span></h2><p class="small">' + pill(s) + ' <span class="tiny muted">' + esc(c.district) + ' · ' + esc(c.vtp) + ' · #' + esc(c.id) + '</span></p>' +
      '<div style="max-height:50vh;overflow:auto">' + (c.msgs || []).map(function (m) {
        return '<div style="border-radius:10px;padding:8px 10px;margin:6px 0;font-size:.88rem;background:' + (m.role === 'VT' ? '#e3f3f0;margin-left:24px' : '#F2ECE0;margin-right:24px') + '"><div class="tiny muted">' + esc(m.role === 'VT' ? 'VT ' + (c.vtName || c.vt) : (m.name || m.by) + ' · ' + m.role) + ' · ' + fmt(m.at) + (m.action && m.action !== 'reply' && m.action !== 'created' ? ' · <b>' + esc(m.action) + '</b>' : '') + '</div>' + esc(m.text || '') + '</div>';
      }).join('') + '</div>' +
      (st.canWrite && c.status !== 'Closed' ? '<label>' + L('जवाब', 'Reply') + '</label><textarea id="ctR" maxlength="1500"></textarea>' : '') +
      '<div class="btns"><button class="btn ghost" id="ctX">' + L('बंद करें', 'Close') + '</button>' +
      (st.canWrite && c.status !== 'Closed' ? '<button class="btn" id="ctSend">' + L('जवाब भेजें', 'Send reply') + '</button>' : '') +
      (canClose && c.status !== 'Closed' ? '<button class="btn teal" id="ctClose">✓ ' + L('टिप्पणी बंद करें', 'Close comment') + '</button>' : '') +
      (canClose && c.status === 'Closed' ? '<button class="btn ghost" id="ctOpen">↺ ' + L('फिर खोलें', 'Reopen') + '</button>' : '') + '</div>', function (b) {
      $('#ctX', b).onclick = closeModal;
      function act(op) {
        var t = ($('#ctR', b) || { value: '' }).value.trim();
        if (op === 'reply' && t.length < 2) return toast(L('जवाब लिखें', 'Write a reply'));
        api('cmAct', { id: c.id, op: op, text: t }).then(function (r) { if (!r.ok) return toast(r.error === 'owner' ? L('सिर्फ़ लिखने वाले या Super Admin बंद कर सकते हैं', 'Only the author or Super Admin can close') : r.error); closeModal(); toast('✓'); render(host); });
      }
      var x1 = $('#ctSend', b); if (x1) x1.onclick = function () { act('reply'); };
      var x2 = $('#ctClose', b); if (x2) x2.onclick = function () { act('close'); };
      var x3 = $('#ctOpen', b); if (x3) x3.onclick = function () { act('reopen'); };
    });
  }
  return { render: render };
})();
