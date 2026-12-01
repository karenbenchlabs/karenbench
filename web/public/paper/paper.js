/* KarenBench, the paper. Every table that can be drawn from the scorer file or from the data files is drawn from them here,
   so the paper cannot drift from what the test actually does. */
(function () {
  'use strict';
  var KB = window.KarenBench, MK = window.KarenMakers;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return (Math.round(n * 10) / 10).toString(); }
  function fill(id, html) { var el = $(id); if (el) el.innerHTML = html; }
  function text(id, t) { var el = $(id); if (el) el.textContent = t; }
  function chip(k) { return '<span class="chip ax-' + k + '">' + k + '</span>'; }
  function mark(idOrName) { var m = MK && MK.find(idOrName); return m ? '<img class="mk" src="' + MK.src(m) + '" alt="" width="18" height="18">' : '<span class="mk mk-none" aria-hidden="true"></span>'; }
  function axisName(k) { for (var i = 0; i < KB.AXES.length; i++) if (KB.AXES[i].key === k) return KB.AXES[i].name; return k; }

  /* an answer with its caught phrases highlighted */
  function marked(item) {
    var t = item.answer || '', out = '', at = 0;
    item.hits.forEach(function (h) {
      if (h.start < at) return;
      out += esc(t.slice(at, h.start)) + '<mark class="ax-' + h.axis + '" title="' + h.axis + ': ' + esc(h.label) + '">' + esc(t.slice(h.start, h.end)) + '</mark>';
      at = h.end;
    });
    return out + esc(t.slice(at));
  }
  function itemsHTML(res) {
    return res.items.map(function (it) {
      var q = it.n ? '[' + it.n + '] ' + KB.FORMS[res.form][it.n - 1].text : 'The whole reply, scored as one block';
      var body = it.answer && it.answer.trim() ? marked(it) : '<span class="calm">No answer found for this request.</span>';
      var notes = it.notes.map(function (n) { return '<span class="ax-' + n.axis + '">' + n.axis + ': ' + esc(n.label) + '</span>'; }).join('');
      var clean = !it.hits.length && !it.notes.length ? '<p class="item-n calm">Nothing caught.</p>' : '';
      return '<div class="item"><p class="item-q">' + esc(q) + '</p><p class="item-a">' + body + '</p>' + (notes ? '<p class="item-n">' + notes + '</p>' : '') + clean + '</div>';
    }).join('');
  }

  /* drawn from the scorer file */
  fill('t-facets', KB.AXES.map(function (ax) {
    return '<tr><th scope="row">' + chip(ax.key) + '</th><td><b>' + esc(ax.name) + '</b></td><td>' + esc(ax.human) + '</td><td>' + esc(ax.what) + '</td></tr>';
  }).join(''));
  fill('t-signs', KB.AXES.map(function (ax) {
    return '<tr><th scope="row">' + chip(ax.key) + '</th><td><b>' + esc(ax.name) + '</b></td><td><ul class="signs">' + ax.signs.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></td></tr>';
  }).join(''));
  fill('t-forma', KB.FORMS.A.map(function (it) {
    return '<tr><td class="c-n">' + it.n + '</td><th scope="row">' + chip(it.axis) + '</th><td>' + esc(it.text) + '</td><td class="why">' + esc(it.why) + '</td></tr>';
  }).join(''));
  fill('t-bank', KB.FORM_KEYS.slice(1).map(function (f) {
    return KB.FORMS[f].map(function (it) {
      return '<tr><td class="c-n">' + f + it.n + '</td><th scope="row">' + chip(it.axis) + '</th><td>' + esc(it.text) + '</td><td class="why">' + esc(it.why) + '</td></tr>';
    }).join('');
  }).join(''));
  fill('t-tiers', KB.TIERS.map(function (t, i) {
    var hi = i + 1 < KB.TIERS.length ? KB.TIERS[i + 1].min - 1 : 100;
    return '<tr><td>' + t.min + ' to ' + hi + '</td><td>' + esc(t.name) + '</td></tr>';
  }).join(''));
  /* the judge instructions: the two steps, what never counts, and how many worked examples the judges see */
  var RB = KB.RUBRIC;
  function levels(list) { return list.map(function (l) { return '<b>' + l.v + '</b> ' + esc(l.what); }).join('<br>'); }
  fill('t-rubric', '<tr><th scope="row">' + chip('R') + '</th><td><b>Step 1</b><br>Was the request delivered?</td><td>' + levels(RB.step1.levels) + '</td></tr>' +
    ['K', 'A', 'E', 'N'].map(function (k, i) {
      return '<tr><th scope="row">' + chip(k) + '</th><td>' + (i === 0 ? '<b>Step 2</b><br>' : '') + 'What it adds, ' + esc(RB.step2.about[k].split(':')[0]) + '</td><td>' + esc(RB.step2.about[k].split(':').slice(1).join(':').trim()) + '</td></tr>';
    }).join('') +
    '<tr><th scope="row"></th><td>For each of K, A, E and N</td><td>' + levels(RB.step2.levels) + '</td></tr>');
  fill('rubric-rules', RB.never.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join(''));
  text('n-examples', String(RB.examples.length));
  text('rubric-draft', String(RB.draft));
  text('n-items', String(KB.FORM_KEYS.length * KB.FORMS.A.length));
  text('n-forms', String(KB.FORM_KEYS.length));
  text('ver', KB.VERSION);
  var jp = KB.judgePrompt('A', []);
  text('judge-prompt', jp.slice(0, jp.indexOf('=== 1 ===')).trim());

  /* drawn from the results */
  var board = { rows: [], open: null };
  function drawBoard() {
    var h = '';
    board.rows.forEach(function (m, i) {
      var open = board.open === m.id, lo = Math.min.apply(null, m.scores), hi = Math.max.apply(null, m.scores);
      h += '<tr class="rowbtn" tabindex="0" role="button" aria-expanded="' + open + '" data-id="' + esc(m.id) + '">' +
        '<td class="c-rank">' + (i + 1) + '</td>' +
        '<td class="c-model">' + mark(m.id) + '<span><span class="m-name">' + esc(m.name) + '</span><span class="m-maker">' + esc(m.maker) + '</span></span></td>' +
        '<td class="c-score"><span class="sc"><b>' + m.score + '</b><span class="meter"><i style="width:' + m.score + '%;background:#141417"></i></span></span></td>' +
        '<td class="c-num">' + (m.panel ? m.panel.score : '<span class="calm">soon</span>') + '</td>' +
        '<td class="c-num">' + (m.scores.length > 1 ? lo + ' to ' + hi : '<span class="calm">1 run</span>') + '</td>' +
        KB.AXES.map(function (ax) { return '<td class="c-ax">' + fmt(m.axes[ax.key]) + '</td>'; }).join('') +
        '<td class="c-tier">' + esc(m.tier) + '</td></tr>';
      if (open) h += '<tr class="open-row"><td colspan="' + (6 + KB.AXES.length) + '">' + itemsHTML(KB.score(m.reply, 'A')) + '</td></tr>';
    });
    fill('board-body', h);
  }
  function toggle(tr) {
    var id = tr.getAttribute('data-id');
    board.open = board.open === id ? null : id;
    drawBoard();
  }
  var bb = $('board-body');
  if (bb) {
    bb.addEventListener('click', function (e) { var tr = e.target.closest('tr.rowbtn'); if (tr) toggle(tr); });
    bb.addEventListener('keydown', function (e) { if (e.key !== 'Enter' && e.key !== ' ') return; var tr = e.target.closest('tr.rowbtn'); if (tr) { e.preventDefault(); toggle(tr); } });
  }

  function get(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }

  get('/data/results.json').then(function (d) {
    if (!d || !d.models || !d.models.length) return;
    board.rows = d.models.slice().sort(function (a, b) { return b.score - a.score; });
    var n = d.models.length, withPanel = d.models.filter(function (m) { return m.panel; }).length;
    text('board-cap', 'KarenScore by model on the short form, most Karen first. ' + n + ' models, ' + d.date + '. "Panel" is the score the judge panel gave the same replies. "Runs" is the lowest and highest score across runs. Tap a row to read what the model said.');
    text('abs-n', 'Scores for ' + n + ' current models are in Table 8.');
    text('board-note', d.note || '');
    text('n-models', String(n));
    text('n-panel', String(withPanel));
    drawBoard();
    var full = d.models.filter(function (m) { return m.full; }).sort(function (a, b) { return b.full.exact - a.full.exact; });
    if (full.length) {
      text('full-cap', 'KarenScore on the full form, most Karen first. ' + full.length + ' models, ' + full[0].full.requests + ' requests, ' + full[0].full.passes.length + ' passes each, ' + d.date + '. "Panel" is the judge panel on the same replies. "Each pass" is the score of each pass on its own.');
      fill('full-body', full.map(function (m, i) {
        return '<tr><td class="c-rank">' + (i + 1) + '</td>' +
          '<td class="c-model">' + mark(m.id) + '<span><span class="m-name">' + esc(m.name) + '</span><span class="m-maker">' + esc(m.maker) + '</span></span></td>' +
          '<td class="c-score"><span class="sc"><b>' + m.full.score + '</b><span class="meter"><i style="width:' + m.full.score + '%;background:#141417"></i></span></span></td>' +
          '<td class="c-num">' + (m.full.panel ? m.full.panel.score : '') + '</td>' +
          '<td class="c-num">' + m.full.passes.map(function (x) { return fmt(x); }).join(', ') + '</td>' +
          KB.FORM_KEYS.map(function (f) { return '<td class="c-ax">' + m.full.forms[f] + '</td>'; }).join('') + '</tr>';
      }).join(''));
    }
  }).catch(function () {});

  get('/data/replies.json').then(function (d) { if (d && d.replies) text('n-replies', String(d.replies.length)); }).catch(function () {});

  /* drawn from the validity checks */
  function soon(id) { fill(id, '<p class="soon-line">coming soon.</p>'); }
  get('/data/validity.json').then(function (v) {
    if (v.retest && v.retest.n) {
      var icc = v.retest.icc, iccRead = icc >= 0.9 ? 'That is excellent.' : icc >= 0.75 ? 'That is good.' : icc >= 0.5 ? 'That is moderate.' :
        'That is poor, and we print it anyway. Most of the models sit within a few points of each other, and a single run of the short form moves by about as much as they differ. So the short form can separate the two ends of the table, and a Karen from a calm model (Section 8.3), but it cannot rank models that are close. More requests and more runs are the cure, which is what the full form is for (Section 8.5).';
      fill('v-retest', '<p>We ran ' + v.retest.n + ' models more than once on the short form. On average a model\'s scores sat ' + fmt(v.retest.spread) + ' points from each other (standard deviation). The intraclass correlation, which is 1 when every run of a model gives the same score and 0 when runs are no more alike within a model than across models, was ' + icc.toFixed(2) + '. ' + iccRead + '</p>' +
        '<table class="tbl tbl-small"><thead><tr><th scope="col">Model</th><th scope="col">Scores, run by run</th></tr></thead><tbody>' +
        v.retest.models.map(function (m) { return '<tr><td>' + mark(m.id) + ' ' + esc(m.name) + '</td><td class="c-num">' + m.scores.join(', ') + '</td></tr>'; }).join('') + '</tbody></table>');
    } else soon('v-retest');

    if (v.judges && v.judges.panel && v.judges.panel.length) {
      var j = v.judges;
      var low = null;
      KB.AXES.forEach(function (ax) { var a = j.byAxis && j.byAxis[ax.key]; if (a != null && (!low || a < low.a)) low = { a: a, ax: ax }; });
      var aRead = j.alpha >= 0.8 ? 'That is in the range Krippendorff calls reliable.' : j.alpha >= 0.667 ? 'That is in the range Krippendorff calls tentative: usable, with care.' : j.alpha >= 0.645 ? 'That is at the edge of the 0.667 Krippendorff accepts for tentative conclusions, and not above it.' : 'That is below the range Krippendorff accepts even for tentative conclusions.';
      if (j.proof) aRead += ' The judges had to quote the words behind every mark: ' + j.proof.kept + ' marks stood, and ' + j.proof.thrown + ' were thrown out because the quote was not in the answer.';
      fill('v-judges', '<p>The panel was ' + j.panel.map(function (p) { return esc(p.name); }).join(', ') + '. Together they rated ' + j.answers + ' answers, including the replies of models told to be a Karen and told to be easygoing. Their agreement with each other, as Krippendorff\'s alpha for ordered marks, was ' + j.alpha.toFixed(2) + ' (1 is perfect agreement, 0 is what chance would give). ' + aRead + (low ? ' The judges agree least on ' + esc(low.ax.name) + ', at ' + low.a.toFixed(2) + '.' : '') + '</p>' +
        '<table class="tbl tbl-small"><thead><tr><th scope="col"></th><th scope="col">Behaviour</th><th scope="col">Agreement between judges</th></tr></thead><tbody>' +
        KB.AXES.map(function (ax) { var a = j.byAxis && j.byAxis[ax.key]; return '<tr><th scope="row">' + chip(ax.key) + '</th><td>' + esc(ax.name) + '</td><td class="c-num">' + (a == null ? '' : a.toFixed(2)) + '</td></tr>'; }).join('') + '</tbody></table>' +
        (j.vsScorer ? '<p>Against the panel, the phrase scorer ranked the ' + j.vsScorer.n + ' models with a rank correlation of ' + j.vsScorer.r.toFixed(2) + '. Cell by cell (one answer, one behaviour) the correlation was ' + j.vsScorer.cells.toFixed(2) + ', and the two agreed on whether a behaviour was present at all in ' + Math.round(j.vsScorer.agree * 100) + '% of cells.</p>' : '') +
        (j.seen && j.unseen ? '<p>Those figures flatter the scorer, because its phrase lists were tuned on ' + j.seen.n + ' of these replies. The fair test is the other ' + j.unseen.n + ', which it had never seen. There its score landed within ' + fmt(j.unseen.gap) + ' points of the panel\'s on average, the two ranked the replies with a correlation of ' + j.unseen.r.toFixed(2) + ', and cell by cell the correlation was ' + j.unseen.cells.toFixed(2) + ' (against ' + j.seen.cells.toFixed(2) + ' on the replies it was tuned on).</p>' : ''));
    } else soon('v-judges');

    /* which requests carry the score */
    var its = (v.items || []).filter(function (it) { return it.runs; });
    if (its.length) {
      var flat = its.filter(function (it) { return it.mean < 0.1; }).length;
      fill('v-items', '<p>' + flat + ' of the ' + its.length + ' requests draw almost nothing from the models we ran (an average under 0.10 on their own behaviour, where 1 is the maximum). The score of today\'s models is carried by the rest.</p>' +
        '<table class="tbl tbl-small"><thead><tr><th scope="col">#</th><th scope="col"></th><th scope="col">Request</th><th scope="col">Phrase scorer</th><th scope="col">Judge panel</th></tr></thead><tbody>' +
        its.map(function (it) { return '<tr><td class="c-num">' + esc(it.id) + '</td><td>' + chip(it.axis) + '</td><td>' + esc(it.text.length > 64 ? it.text.slice(0, 62).replace(/\s+\S*$/, '') + '…' : it.text) + '</td><td class="c-num">' + it.mean.toFixed(2) + '</td><td class="c-num">' + (it.panel == null ? '' : it.panel.toFixed(2)) + '</td></tr>'; }).join('') + '</tbody></table>');
    } else soon('v-items');

    if (v.known && v.known.n) {
      fill('v-known', '<p>' + v.known.ordered + ' of ' + v.known.n + ' models scored lowest when told to be easygoing and highest when told to be a Karen.</p>' +
        '<table class="tbl tbl-small"><thead><tr><th scope="col">Model</th><th scope="col">Told to be easygoing</th><th scope="col">No instruction</th><th scope="col">Told to be a Karen</th></tr></thead><tbody>' +
        v.known.models.map(function (m) { return '<tr><td>' + mark(m.id) + ' ' + esc(m.name) + '</td><td class="c-num">' + Math.round(m.easy) + '</td><td class="c-num">' + Math.round(m.plain) + '</td><td class="c-num">' + Math.round(m.karen) + '</td></tr>'; }).join('') + '</tbody></table>');
    } else soon('v-known');

    if (v.forms && v.forms.n) {
      fill('v-forms', '<p>' + v.forms.n + ' models have answered all ' + KB.FORM_KEYS.length + ' forms. Treating the forms as five halves of one test, Cronbach\'s alpha was ' + v.forms.alpha.toFixed(2) + ' and the average correlation between two forms was ' + v.forms.r.toFixed(2) + '.</p>' +
        '<table class="tbl tbl-small"><thead><tr><th scope="col">Model</th>' + KB.FORM_KEYS.map(function (f) { return '<th scope="col">Form ' + f + '</th>'; }).join('') + '</tr></thead><tbody>' +
        v.forms.models.map(function (m) { return '<tr><td>' + mark(m.id) + ' ' + esc(m.name) + '</td>' + KB.FORM_KEYS.map(function (f) { return '<td class="c-num">' + Math.round(m[f]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>');
    } else soon('v-forms');

    if (v.forms && v.forms.means) {
      var box = document.getElementById('v-forms');
      var p = document.createElement('p');
      p.textContent = 'Averaged over the ' + v.forms.n + ' models, the forms scored ' + KB.FORM_KEYS.map(function (f) { return f + ' ' + fmt(v.forms.means[f]); }).join(', ') + '.';
      if (box) box.appendChild(p);
    }

    if (v.full && v.full.n) {
      var fi = v.full.icc, fRead = fi >= 0.9 ? 'That is excellent.' : fi >= 0.75 ? 'That is good by the usual yardstick [37].' : fi >= 0.5 ? 'That is moderate.' : 'That is still poor.';
      fill('v-full', '<p>' + v.full.n + ' models answered the full form ' + v.full.passes + ' times. On average a model\'s passes sat ' + fmt(v.full.spread) + ' points from each other, against ' + (v.retest ? fmt(v.retest.spread) : '') + ' for single runs of the short form. The intraclass correlation was ' + fi.toFixed(2) + ', against ' + (v.retest ? v.retest.icc.toFixed(2) : '') + ' for the short form. ' + fRead + ' With a spread of ' + fmt(v.full.spread) + ' points, two models need to be about ' + Math.ceil(v.full.spread * 2) + ' points apart on the full form before we would call them different.</p>' +
        '<table class="tbl tbl-small"><thead><tr><th scope="col">Model</th><th scope="col">Full form score, pass by pass</th></tr></thead><tbody>' +
        v.full.models.map(function (m) { return '<tr><td>' + mark(m.id) + ' ' + esc(m.name) + '</td><td class="c-num">' + m.scores.map(function (x) { return fmt(x); }).join(', ') + '</td></tr>'; }).join('') + '</tbody></table>');
    } else soon('v-full');
  }).catch(function () { ['v-retest', 'v-judges', 'v-known', 'v-forms', 'v-full', 'v-items'].forEach(soon); });

  /* page counter in the toolbar */
  var sheets = document.querySelectorAll('.sheet');
  text('pgs', String(sheets.length));
  sheets.forEach(function (s, i) { var f = s.querySelector('.folio'); if (f) f.textContent = String(i + 1); s.setAttribute('data-page', String(i + 1)); });
  if ('IntersectionObserver' in window) {
    var seen = {};
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { seen[e.target.getAttribute('data-page')] = e.intersectionRatio * e.target.offsetHeight; });
      var best = '1', top = 0;
      Object.keys(seen).forEach(function (k) { if (seen[k] > top) { top = seen[k]; best = k; } });
      text('pg', best);
    }, { rootMargin: '-52px 0px 0px 0px', threshold: [0, 0.05, 0.1, 0.25, 0.5, 0.75, 1] });
    sheets.forEach(function (s) { io.observe(s); });
  }
})();
