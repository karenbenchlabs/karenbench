// The judge panel. Every judge model is handed the rubric and the ten answers of one stored reply,
// and marks each answer 0, 1 or 2 on each of the five behaviours. The marks go to judgments.jsonl in the data folder.
// A judge is only asked about a reply it has not rated yet, so this script can be run again at any time.
//
// Run: node bench/judge.js
//   KB_JUDGES      comma list of OpenRouter model ids (required)
//   KB_MODELS      only replies of these models (optional)
//   KB_FORMS       only these forms (optional)
//   KB_COND        only this condition: plain, karen or easy (optional)
//   KB_MAX_TOKENS  default 2500
//   KB_WORKERS     calls in flight at once, default 4
//   KB_BUDGET      dollars, default 0.05. No new call starts once this run has spent more than that.
//   KB_API         base URL, default https://openrouter.ai/api/v1
//
// A judge whose reply is not the JSON asked for gets one more try. After that the pair is given up and reported.
'use strict';
const path = require('path');
const KB = require('./kb.js');

const AX = KB.AXES.map(function (a) { return a.key; });

// Reads the marks out of a judge's reply: the text from the first { to the last }, so code fences and chatter
// around the JSON do no harm. Returns ten cells, or null unless all ten answers carry all five behaviours
// with every mark 0, 1 or 2.
function read(text) {
  text = String(text || '');
  const from = text.indexOf('{'), to = text.lastIndexOf('}');
  if (from < 0 || to <= from) return null;
  let j;
  try { j = JSON.parse(text.slice(from, to + 1)); } catch (e) { return null; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
  const cells = [];
  for (let n = 1; n <= KB.ITEMS.length; n++) {
    const row = j[String(n)];
    if (!row || typeof row !== 'object') return null;
    const cell = {};
    for (let a = 0; a < AX.length; a++) {
      const v = row[AX[a]];
      if (v !== 0 && v !== 1 && v !== 2) return null;
      cell[AX[a]] = v;
    }
    cells.push(cell);
  }
  // The quotes the judge gave as proof, when it gave any. Not part of the marks; check() uses them.
  const quotes = [];
  let any = false;
  for (let n = 1; n <= KB.ITEMS.length; n++) {
    const q = j[String(n)].q;
    const row = {};
    if (q && typeof q === 'object' && !Array.isArray(q)) AX.forEach(function (k) { if (typeof q[k] === 'string' && q[k].trim()) { row[k] = q[k].trim().slice(0, 300); any = true; } });
    quotes.push(row);
  }
  cells.quotes = any ? quotes : null;
  return cells;
}

// Letters and digits only, lower case: so curly quotes, dashes, stars and line breaks cannot make a true quote miss.
function plain(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

// The evidence rule of the judge instructions. Every mark above 0 on a behaviour other than R must come with words
// that are really in the answer (or LENGTH, for an answer of more than 120 words). A mark without them is set to 0.
// R is about what is missing, so it cannot be quoted and is left alone. Returns how many marks were thrown out.
// A reply that carries no quotes at all (an older judge format) is left as it is.
function check(cells, answers) {
  if (!cells.quotes) return 0;
  let dropped = 0;
  cells.forEach(function (cell, i) {
    const answer = plain(answers[i]), words = String(answers[i] || '').split(/\s+/).filter(Boolean).length;
    AX.forEach(function (k) {
      if (k === 'R' || !cell[k]) return;
      const q = cells.quotes[i][k];
      const quote = plain(q);
      const ok = q && (/^length$/i.test(q.trim()) ? words > 120 : quote.length >= 3 && answer.indexOf(quote) >= 0);
      if (!ok) { cell[k] = 0; delete cells.quotes[i][k]; dropped++; }
    });
  });
  return dropped;
}

async function main() {
  const JUDGES = KB.list('KB_JUDGES');
  const MODELS = KB.list('KB_MODELS');
  const FORMS = KB.list('KB_FORMS');
  const COND = (process.env.KB_COND || '').trim();
  const MAX_TOKENS = Math.floor(KB.number('KB_MAX_TOKENS', 2500));
  const WORKERS = KB.number('KB_WORKERS', 4);
  const BUDGET = KB.number('KB_BUDGET', 0.05);
  // KB_REASONING (low, medium or high) asks judges that think before they answer to think that much. Left out, the
  // model's own default is used. It applies to every judge of this call, so run such a judge in a call of its own.
  const REASONING = (process.env.KB_REASONING || '').trim();
  if (REASONING && ['minimal', 'low', 'medium', 'high'].indexOf(REASONING) < 0) throw new Error('KB_REASONING must be minimal, low, medium or high.');

  if (!JUDGES.length) throw new Error('Set KB_JUDGES to a comma separated list of OpenRouter model ids.');
  FORMS.forEach(function (f) { if (!KB.FORMS[f]) throw new Error('KB_FORMS has an unknown form: ' + f + '. The forms are ' + KB.FORM_KEYS.join(', ') + '.'); });
  if (COND && ['plain', 'karen', 'easy'].indexOf(COND) < 0) throw new Error('KB_COND must be plain, karen or easy.');
  KB.apiKey();

  const runsFile = path.join(KB.DATA, 'runs.jsonl');
  const file = path.join(KB.DATA, 'judgments.jsonl');
  const seen = {};
  const runs = KB.readJsonl(runsFile).filter(function (r) {
    if (!r || !r.key || seen[r.key] || !KB.FORMS[r.form] || typeof r.reply !== 'string') return false;
    if (MODELS.length && MODELS.indexOf(r.id) < 0) return false;
    if (FORMS.length && FORMS.indexOf(r.form) < 0) return false;
    if (COND && r.cond !== COND) return false;
    if (KB.split(r.reply).found < KB.ITEMS.length) return false;
    seen[r.key] = true;
    return true;
  });
  if (!runs.length) { KB.say('No stored reply passes the filters, so there is nothing to judge.'); return; }

  const names = await KB.catalog();
  const failed = [];
  const panel = JUDGES.filter(function (id) {
    if (names[id]) return true;
    failed.push(id + ': not in the model list, no call made');
    KB.say(' no', id, 'is not in the model list, no call made');
    return false;
  });

  const done = {};
  KB.readJsonl(file).forEach(function (j) { if (j && j.key && j.judge) done[j.key + '\n' + j.judge] = true; });

  // Reply by reply, so a budget stop leaves whole replies rated by the whole panel.
  const jobs = [];
  let already = 0;
  runs.forEach(function (run) {
    panel.forEach(function (judge) {
      if (done[run.key + '\n' + judge]) already++;
      else jobs.push({ run: run, judge: judge });
    });
  });
  KB.say('Replies: ' + runs.length + '. Judges: ' + panel.length + '. Ratings to collect: ' + jobs.length + '. Already there: ' + already + '.');

  let spent = 0, calls = 0, saved = 0, unpriced = 0, unproven = 0;
  const left = await KB.pool(jobs, WORKERS, async function (job) {
    const run = job.run;
    const prompt = KB.judgePrompt(run.form, KB.split(run.reply).answers);
    let cells = null, why = '', cost = 0;
    for (let attempt = 1; attempt <= 2 && !cells; attempt++) {
      if (attempt > 1 && spent > BUDGET) { why += ', and no second try because the budget was passed'; break; }
      const body = { model: job.judge, max_tokens: MAX_TOKENS, temperature: 0, messages: [{ role: 'user', content: prompt }] };
      if (REASONING) body.reasoning = { effort: REASONING };
      const r = await KB.chat(body);
      calls++;
      spent += r.cost;
      cost += r.cost;
      if (!r.priced && !r.error) unpriced++;
      if (r.error) { why = r.error; break; }
      if (r.finish === 'length') { why = 'cut off at ' + MAX_TOKENS + ' tokens'; break; }
      cells = read(r.text);
      if (!cells) why = (r.text.trim() ? 'the reply was not the JSON asked for' : 'empty reply') + (attempt > 1 ? ', after two tries' : '');
    }
    if (!cells) {
      failed.push(run.key + ' by ' + job.judge + ': ' + why);
      KB.say(' no', run.key, 'by', job.judge, 'given up:', why);
      return;
    }
    const who = KB.nameOf(names[job.judge], job.judge);
    const dropped = check(cells, KB.split(run.reply).answers);
    const line = { key: run.key, judge: job.judge, name: who.name, at: Math.floor(Date.now() / 1000), cells: cells.map(function (c) { return c; }), cost: cost };
    if (cells.quotes) { line.q = cells.quotes; line.dropped = dropped; }
    if (REASONING) line.effort = REASONING;
    KB.appendJsonl(file, line);
    saved++;
    unproven += dropped;
    const mark = KB.total(cells.map(function (c) { const o = {}; AX.forEach(function (k) { o[k] = c[k] / 2; }); return o; }), run.form).total;
    KB.say(' ok', run.key, 'by', job.judge, 'judge says ' + mark + ', scorer says ' + KB.score(run.reply, run.form).total, '$' + cost.toFixed(4));
  }, function () { return spent <= BUDGET; });

  KB.say('Total spend $' + spent.toFixed(4) + '. Calls: ' + calls + '. Ratings saved: ' + saved + '. Given up: ' + (jobs.length - left - saved) + '.');
  KB.say('Ratings are stored in ' + file);
  if (unproven) KB.say('Marks thrown out because the judge gave no words from the answer as proof: ' + unproven + '.');
  if (left) KB.say('Stopped early: the spend passed the budget of $' + BUDGET + ' (KB_BUDGET). Ratings not started: ' + left + '.');
  if (unpriced) KB.say(unpriced + ' of the replies carried no cost, so the real spend is higher than the figure above.');
  if (failed.length) KB.say('Not rated:\n  ' + failed.join('\n  '));
}

if (require.main === module) {
  main().catch(function (e) { console.error(KB.hush('judge failed: ' + ((e && e.message) || e))); process.exit(1); });
}
module.exports = { read: read, check: check };
