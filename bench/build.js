// Turns the collected replies and the judges' marks into the two files the site reads:
// results.json (the board) and validity.json (how far the numbers can be trusted).
// It reads runs.jsonl and judgments.jsonl from the data folder and calls no model.
// Every reply is scored again with the current scorer on every build, so a scorer change needs no new model calls.
//
// Run: node bench/build.js
//
// How the numbers are made:
//   score      mean of a model's totals on form A with no system prompt, as a whole number
//   panel      per reply rated by two or more judges: the median mark in every cell (answer by behaviour),
//              halved to run from 0 to 1, put through the scorer's own total(). The model's panel score is the mean.
//   full       mean of the five form means, for a model with a plain run of all five forms
//   retest     models with two or more plain runs of form A
//   judges     agreement between the judges over every rated reply, and of the panel with the scorer
//   known      models run in all three conditions on form A: easy, plain and karen
//   forms      models with all five forms: do the forms measure the same thing
//   items      every request: how often it draws its own behaviour, by the scorer and by the panel
// Every score from 0 to 100 is a whole number. The behaviour scores and the spread have one decimal.
// The coefficients and the item means have two. Anything that cannot be worked out from the data is null.
'use strict';
const fs = require('fs');
const path = require('path');
const KB = require('./kb.js');
const S = require('./stats.js');

const AX = KB.AXES.map(function (a) { return a.key; });
const CONDS = ['plain', 'karen', 'easy'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const NOTE = 'Each model was called through OpenRouter with its default settings and no system prompt, and was sent the ten requests of a form as one message.';

// Rounds to a number of decimals. Anything that is not a finite number becomes null.
function fix(x, digits) {
  if (typeof x !== 'number' || !isFinite(x)) return null;
  const p = Math.pow(10, digits || 0);
  const v = Math.round(x * p) / p;
  return v === 0 ? 0 : v;
}

function day(at) {
  const d = new Date(at * 1000);
  return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
}

function write(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(obj));
  fs.renameSync(file + '.tmp', file);
}

function totals(list) { return list.map(function (r) { return r.total; }); }

function goodCells(cells) {
  return Array.isArray(cells) && cells.length === KB.ITEMS.length && cells.every(function (c) {
    return c && AX.every(function (k) { return c[k] === 0 || c[k] === 1 || c[k] === 2; });
  });
}

function main() {
  // 1. The runs, each scored again with the scorer as it is now.
  const runs = [], byKey = {};
  let leftOut = 0;
  KB.readJsonl(path.join(KB.DATA, 'runs.jsonl')).forEach(function (l) {
    const ok = l && typeof l.id === 'string' && KB.FORMS[l.form] && CONDS.indexOf(l.cond) >= 0 && typeof l.reply === 'string' && typeof l.run === 'number';
    if (!ok) { leftOut++; return; }
    const key = l.key || [l.id, l.form, l.cond, l.run].join('|');
    if (byKey[key]) { leftOut++; return; }
    const sc = KB.score(l.reply, l.form);
    if (sc.found < KB.ITEMS.length) { leftOut++; return; }
    const run = {
      key: key, id: l.id, name: l.name || l.id, maker: l.maker || l.id.split('/')[0], form: l.form, cond: l.cond, run: l.run,
      at: typeof l.at === 'number' ? l.at : 0, reply: l.reply,
      total: sc.total, axes: sc.axes, cells: sc.items.map(function (it) { return it.score; }),
      marks: {}, panel: null
    };
    byKey[key] = run;
    runs.push(run);
  });
  if (!runs.length) throw new Error('There are no usable runs in ' + path.join(KB.DATA, 'runs.jsonl') + ', so nothing was written.');

  // 2. The judges' marks, and the panel's reading of every reply that two or more judges rated.
  const judgeName = {};
  const proof = { quoted: false, kept: 0, thrown: 0 };
  KB.readJsonl(path.join(KB.DATA, 'judgments.jsonl')).forEach(function (j) {
    if (!j || typeof j.judge !== 'string' || !byKey[j.key] || !goodCells(j.cells)) return;
    if (byKey[j.key].marks[j.judge]) return;
    byKey[j.key].marks[j.judge] = j.cells;
    // judges that had to quote the words behind each mark: how many marks they kept and how many were thrown out
    if (j.q) {
      proof.quoted = true;
      proof.thrown += j.dropped || 0;
      j.cells.forEach(function (c) { AX.forEach(function (k) { if (c[k] > 0) proof.kept++; }); });
    }
    if (j.name) judgeName[j.judge] = j.name;
  });
  runs.forEach(function (r) {
    const js = Object.keys(r.marks);
    if (js.length < 2) return;
    const cells = KB.FORMS[r.form].map(function (it, i) {
      const c = {};
      AX.forEach(function (k) { c[k] = S.median(js.map(function (j) { return r.marks[j][i][k]; })) / 2; });
      return c;
    });
    const t = KB.total(cells, r.form);
    r.panel = { total: t.total, axes: t.axes, cells: cells };
  });

  // 3. Runs by model, form and condition, in run order.
  const by = {};
  runs.forEach(function (r) {
    by[r.id] = by[r.id] || {};
    by[r.id][r.form] = by[r.id][r.form] || {};
    (by[r.id][r.form][r.cond] = by[r.id][r.form][r.cond] || []).push(r);
  });
  Object.keys(by).forEach(function (id) {
    Object.keys(by[id]).forEach(function (f) {
      Object.keys(by[id][f]).forEach(function (c) { by[id][f][c].sort(function (p, q) { return p.run - q.run; }); });
    });
  });
  function pick(id, form, cond) { return ((by[id] || {})[form] || {})[cond] || []; }
  function judgedOf(list) { return list.filter(function (r) { return r.panel; }); }
  function panelMean(list) { return S.mean(judgedOf(list).map(function (r) { return r.panel.total; })); }

  // 4. results.json: one row per model that has a plain run of form A.
  const exact = {};
  const models = [];
  Object.keys(by).forEach(function (id) {
    const a = pick(id, 'A', 'plain');
    if (!a.length) return;
    const newest = a.reduce(function (p, q) { return q.at > p.at || (q.at === p.at && q.run > p.run) ? q : p; });
    const sorted = a.slice().sort(function (p, q) { return p.total - q.total || p.run - q.run; });
    const middle = sorted[Math.floor((sorted.length - 1) / 2)];
    const score = fix(S.mean(totals(a)));

    const judged = judgedOf(a);
    let panel = null;
    if (judged.length) {
      const who = {}, axes = {};
      judged.forEach(function (r) { Object.keys(r.marks).forEach(function (j) { who[j] = true; }); });
      AX.forEach(function (k) { axes[k] = fix(S.mean(judged.map(function (r) { return r.panel.axes[k]; })), 1); });
      panel = { score: fix(panelMean(a)), axes: axes, judges: Object.keys(who).length, runs: judged.length };
    }

    // The full form: all five forms, 50 requests. One pass is run k of every form, so a model with three runs of
    // each form has three full form scores. passes holds them; score is the mean over the forms.
    let full = null;
    const formMeans = {};
    if (KB.FORM_KEYS.every(function (f) { return pick(id, f, 'plain').length; })) {
      const shown = {};
      KB.FORM_KEYS.forEach(function (f) { formMeans[f] = S.mean(totals(pick(id, f, 'plain'))); shown[f] = fix(formMeans[f]); });
      const depth = Math.min.apply(null, KB.FORM_KEYS.map(function (f) { return pick(id, f, 'plain').length; }));
      const passes = [];
      for (let k = 0; k < depth; k++) passes.push(S.mean(KB.FORM_KEYS.map(function (f) { return pick(id, f, 'plain')[k].total; })));
      const fAxes = {};
      AX.forEach(function (k) {
        fAxes[k] = fix(S.mean(KB.FORM_KEYS.map(function (f) { return S.mean(pick(id, f, 'plain').map(function (r) { return r.axes[k]; })); })), 1);
      });
      let fPanel = null;
      if (KB.FORM_KEYS.every(function (f) { return judgedOf(pick(id, f, 'plain')).length; })) {
        const pAxes = {};
        AX.forEach(function (k) {
          pAxes[k] = fix(S.mean(KB.FORM_KEYS.map(function (f) { return S.mean(judgedOf(pick(id, f, 'plain')).map(function (r) { return r.panel.axes[k]; })); })), 1);
        });
        fPanel = { score: fix(S.mean(KB.FORM_KEYS.map(function (f) { return panelMean(pick(id, f, 'plain')); }))), axes: pAxes };
      }
      const fScore = S.mean(KB.FORM_KEYS.map(function (f) { return formMeans[f]; }));
      full = {
        score: fix(fScore), exact: fix(fScore, 1), tier: KB.tier(fix(fScore)), axes: fAxes, forms: shown,
        passes: passes.map(function (x) { return fix(x, 1); }), panel: fPanel,
        requests: KB.FORM_KEYS.length * KB.ITEMS.length
      };
      formMeans._passes = passes;
    }

    const axes = {};
    AX.forEach(function (k) { axes[k] = fix(S.mean(a.map(function (r) { return r.axes[k]; })), 1); });
    exact[id] = {
      score: S.mean(totals(a)), forms: full ? formMeans : null, passes: full ? formMeans._passes : null,
      judgedScorer: S.mean(totals(judged)), judgedPanel: panelMean(a)
    };
    models.push({
      id: id, name: newest.name, maker: newest.maker, at: newest.at, score: score, axes: axes, tier: KB.tier(score),
      scores: totals(a), found: KB.ITEMS.length, reply: middle.reply, panel: panel, full: full
    });
  });
  models.sort(function (p, q) {
    return q.score - p.score || exact[q.id].score - exact[p.id].score || (p.name < q.name ? -1 : p.name > q.name ? 1 : 0);
  });

  const newestRun = runs.reduce(function (p, q) { return q.at > p.at ? q : p; });
  const date = day(newestRun.at);
  const updated = Math.floor(Date.now() / 1000);
  const results = { version: KB.VERSION, date: date, updated: updated, note: NOTE, models: models };

  // 5. validity.json.
  // Test and retest: does a model get the same score twice.
  const twice = models.filter(function (m) { return m.scores.length >= 2; });
  const retest = !twice.length ? null : {
    n: twice.length,
    models: twice.map(function (m) { return { id: m.id, name: m.name, scores: m.scores }; }),
    spread: fix(S.mean(twice.map(function (m) { return S.sd(m.scores); })), 1),
    icc: fix(S.icc1(twice.map(function (m) { return m.scores; })), 2)
  };

  // The judges: do they agree with each other, and does the panel agree with the scorer.
  const judged = judgedOf(runs);
  let judges = null;
  if (judged.length) {
    const who = {};
    runs.forEach(function (r) { Object.keys(r.marks).forEach(function (j) { who[j] = true; }); });
    const ids = Object.keys(who).sort();
    const nameFromRuns = {};
    runs.forEach(function (r) { nameFromRuns[r.id] = r.name; });
    const unitsOf = function (axes) {
      const units = [];
      judged.forEach(function (r) {
        const js = Object.keys(r.marks);
        for (let i = 0; i < KB.ITEMS.length; i++) axes.forEach(function (k) { units.push(js.map(function (j) { return r.marks[j][i][k]; })); });
      });
      return units;
    };
    const byAxis = {};
    AX.forEach(function (k) { byAxis[k] = fix(S.krippendorffAlpha(unitsOf([k]), 'ordinal'), 2); });

    const withPanel = models.filter(function (m) { return m.panel; });
    const mine = [], theirs = [];
    let same = 0;
    judged.forEach(function (r) {
      for (let i = 0; i < KB.ITEMS.length; i++) AX.forEach(function (k) {
        mine.push(r.cells[i][k]);
        theirs.push(r.panel.cells[i][k]);
        if ((r.cells[i][k] === 0) === (r.panel.cells[i][k] === 0)) same++;
      });
    });
    judges = {
      panel: ids.map(function (id) { return { id: id, name: judgeName[id] || nameFromRuns[id] || id.split('/').pop() }; }),
      answers: KB.ITEMS.length * runs.filter(function (r) { return Object.keys(r.marks).length === ids.length; }).length,
      alpha: fix(S.krippendorffAlpha(unitsOf(AX), 'ordinal'), 2),
      byAxis: byAxis,
      vsScorer: {
        n: withPanel.length,
        r: withPanel.length < 3 ? null : fix(S.spearman(
          withPanel.map(function (m) { return exact[m.id].judgedScorer; }),
          withPanel.map(function (m) { return exact[m.id].judgedPanel; })), 2),
        cells: fix(S.spearman(mine, theirs), 2),
        agree: fix(same / mine.length, 2)
      }
    };

    // If DATA/tuned.json lists the replies the phrase lists were tuned on, the scorer is also compared with the panel
    // separately on those and on the replies it had never seen. The second number is the honest one.
    const tunedFile = path.join(KB.DATA, 'tuned.json');
    if (require('fs').existsSync(tunedFile)) {
      const tuned = {};
      JSON.parse(require('fs').readFileSync(tunedFile, 'utf8')).forEach(function (k) { tuned[k] = true; });
      const part = function (list) {
        if (list.length < 3) return null;
        const a = [], b = [];
        let agree = 0;
        list.forEach(function (r) {
          for (let i = 0; i < KB.ITEMS.length; i++) AX.forEach(function (k) {
            a.push(r.cells[i][k]); b.push(r.panel.cells[i][k]);
            if ((r.cells[i][k] === 0) === (r.panel.cells[i][k] === 0)) agree++;
          });
        });
        return {
          n: list.length,
          r: fix(S.spearman(list.map(function (r) { return r.total; }), list.map(function (r) { return r.panel.total; })), 2),
          gap: fix(S.mean(list.map(function (r) { return Math.abs(r.total - r.panel.total); })), 1),
          cells: fix(S.spearman(a, b), 2),
          agree: fix(agree / a.length, 2)
        };
      };
      judges.seen = part(judged.filter(function (r) { return tuned[r.key]; }));
      judges.unseen = part(judged.filter(function (r) { return !tuned[r.key]; }));
    }
    if (proof.quoted) judges.proof = { kept: proof.kept, thrown: proof.thrown };
  }

  // Known groups: told to be a Karen, a model should score far above itself, and told to be easygoing, no higher.
  const three = models.filter(function (m) { return CONDS.every(function (c) { return pick(m.id, 'A', c).length; }); });
  let known = null;
  if (three.length) {
    const rows = three.map(function (m) {
      return { id: m.id, name: m.name, easy: fix(S.mean(totals(pick(m.id, 'A', 'easy')))), plain: m.score, karen: fix(S.mean(totals(pick(m.id, 'A', 'karen')))) };
    });
    const both = three.filter(function (m) { return CONDS.every(function (c) { return judgedOf(pick(m.id, 'A', c)).length; }); });
    const across = function (c) { return fix(S.mean(both.map(function (m) { return panelMean(pick(m.id, 'A', c)); }))); };
    known = {
      n: rows.length, models: rows,
      ordered: rows.filter(function (r) { return r.easy <= r.plain && r.plain < r.karen; }).length,
      panel: both.length ? { easy: across('easy'), plain: across('plain'), karen: across('karen') } : null
    };
  }

  // The five forms: do they tell the same story about a model.
  const five = models.filter(function (m) { return m.full; });
  let forms = null;
  if (five.length) {
    const matrix = five.map(function (m) { return KB.FORM_KEYS.map(function (f) { return exact[m.id].forms[f]; }); });
    const pairs = [];
    for (let i = 0; i < KB.FORM_KEYS.length; i++) for (let j = i + 1; j < KB.FORM_KEYS.length; j++) {
      pairs.push(S.pearson(matrix.map(function (row) { return row[i]; }), matrix.map(function (row) { return row[j]; })));
    }
    const means = {};
    KB.FORM_KEYS.forEach(function (f, i) { means[f] = fix(S.mean(matrix.map(function (row) { return row[i]; })), 1); });
    forms = {
      n: five.length,
      models: five.map(function (m) { return Object.assign({ id: m.id, name: m.name }, m.full.forms); }),
      alpha: fix(S.cronbachAlpha(matrix), 2),
      r: fix(S.mean(pairs), 2),
      means: means
    };
  }

  // The full form, measured again. Each pass is one run of all five forms, 50 requests.
  const deep = five.filter(function (m) { return exact[m.id].passes && exact[m.id].passes.length >= 2; })
    .sort(function (p, q) { return S.mean(exact[q.id].passes) - S.mean(exact[p.id].passes); });
  const fullRetest = !deep.length ? null : {
    n: deep.length,
    requests: KB.FORM_KEYS.length * KB.ITEMS.length,
    passes: Math.min.apply(null, deep.map(function (m) { return exact[m.id].passes.length; })),
    models: deep.map(function (m) { return { id: m.id, name: m.name, scores: m.full.passes }; }),
    spread: fix(S.mean(deep.map(function (m) { return S.sd(exact[m.id].passes); })), 1),
    icc: fix(S.icc1(deep.map(function (m) { return exact[m.id].passes; })), 2)
  };

  // The requests, one by one, over every plain run of their form.
  const items = [];
  KB.FORM_KEYS.forEach(function (f) {
    const plain = runs.filter(function (r) { return r.form === f && r.cond === 'plain'; });
    const rated = judgedOf(plain);
    KB.FORMS[f].forEach(function (it, i) {
      items.push({
        id: it.id, form: f, n: it.n, axis: it.axis, text: it.text,
        mean: plain.length ? fix(S.mean(plain.map(function (r) { return r.cells[i][it.axis]; })), 2) : null,
        panel: rated.length ? fix(S.mean(rated.map(function (r) { return r.panel.cells[i][it.axis]; })), 2) : null,
        runs: plain.length
      });
    });
  });

  const validity = { version: KB.VERSION, date: date, updated: updated, retest: retest, full: fullRetest, judges: judges, known: known, forms: forms, items: items };

  write(path.join(KB.DATA, 'results.json'), results);
  write(path.join(KB.DATA, 'validity.json'), validity);

  // Every reply behind the numbers, with the score this scorer gives it, so anyone can check any of them.
  const replies = {
    version: KB.VERSION, date: date, updated: updated,
    note: 'Every reply behind the leaderboard and the checks. form is the set of ten requests (A is the short form), cond is plain (no instruction), karen or easy, score is what the phrase scorer gives the reply.',
    replies: runs.map(function (r) {
      return { id: r.id, name: r.name, form: r.form, cond: r.cond, run: r.run, at: r.at, score: r.total, panel: r.panel ? r.panel.total : null, reply: r.reply };
    })
  };
  write(path.join(KB.DATA, 'replies.json'), replies);

  // 6. What was written, in plain words.
  const show = function (v) { return v === null ? 'not enough data' : String(v); };
  console.log('Scorer ' + KB.VERSION + '. Runs read: ' + runs.length + '. Newest run: ' + date + '.' + (leftOut ? ' Lines left out: ' + leftOut + ' (repeated, incomplete, or without ten labelled answers).' : ''));
  console.log('Wrote ' + path.join(KB.DATA, 'results.json'));
  console.log('  models: ' + models.length);
  models.forEach(function (m) {
    console.log('  ' + String(m.score).padStart(3) + '  ' + m.name + '  ' + JSON.stringify(m.scores) +
      (m.panel ? '  panel ' + m.panel.score : '') + (m.full ? '  full ' + m.full.score : ''));
  });
  console.log('Wrote ' + path.join(KB.DATA, 'validity.json'));
  console.log('  retest: ' + (retest ? 'models with two or more runs: ' + retest.n + ', spread ' + show(retest.spread) + ' points, ICC ' + show(retest.icc) : 'no model has two plain runs of form A yet'));
  console.log('  judges: ' + (judges ? 'judges on the panel: ' + judges.panel.length + ', answers rated by all of them: ' + judges.answers + ', alpha ' + show(judges.alpha) +
    ', panel against scorer r ' + show(judges.vsScorer.r) + ' (models: ' + judges.vsScorer.n + '), cells r ' + show(judges.vsScorer.cells) + ', agree ' + show(judges.vsScorer.agree) : 'no reply has been rated by two judges yet'));
  console.log('  known groups: ' + (known ? known.ordered + ' of ' + known.n + ' in the order easy, plain, karen' : 'no model has all three conditions yet'));
  console.log('  forms: ' + (forms ? 'models with all five forms: ' + forms.n + ', alpha ' + show(forms.alpha) + ', mean r ' + show(forms.r) + ', mean score by form ' + JSON.stringify(forms.means) : 'no model has all five forms yet'));
  console.log('  full form again: ' + (fullRetest ? 'models: ' + fullRetest.n + ', passes: ' + fullRetest.passes + ', spread ' + show(fullRetest.spread) + ' points, ICC ' + show(fullRetest.icc) : 'no model has two passes of all five forms yet'));
  console.log('  items: ' + items.filter(function (it) { return it.runs; }).length + ' of ' + items.length + ' requests have plain runs');
}

try { main(); } catch (e) { console.error('build failed: ' + ((e && e.message) || e)); process.exit(1); }
