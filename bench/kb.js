// The shared base of the KarenBench pipeline. Every bench script requires this file, so they all use one scorer,
// one data folder and one way of talking to OpenRouter.
// It exports everything the scorer exports (VERSION, FORMS, score, total and so on), plus DATA, readJsonl,
// appendJsonl and the small helpers below.
// The API key is read here and nowhere else. It is never printed and never written to a file.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// The scorer comes from the first of these that exists.
const places = [];
if (process.env.KB_JS) places.push(path.join(process.env.KB_JS, 'battery.js'));
places.push(path.join(__dirname, '..', 'web', 'public', 'js', 'battery.js'));
places.push(path.join(__dirname, '..', 'site', 'js', 'battery.js'));
const SCORER = places.find(function (f) { return fs.existsSync(f); });
if (!SCORER) throw new Error('battery.js was not found. Looked in: ' + places.join(', '));

// The scorer is run here as plain CommonJS, whatever the folder it sits in says about its files.
// A plain require would refuse it under web, because the package.json there marks every .js file as an ES module.
function load(file) {
  const mod = { exports: {} };
  const src = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  const wrap = vm.runInThisContext('(function (module, exports) {' + src + '\n})', { filename: file });
  wrap.call(mod.exports, mod, mod.exports);
  return mod.exports;
}
const scorer = load(SCORER);
if (!scorer || typeof scorer.score !== 'function') throw new Error(SCORER + ' did not load as the KarenBench scorer.');

const DATA = process.env.KB_DATA || path.join(__dirname, '..', 'data');
const API = (process.env.KB_API || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');

// Reads a file of one JSON object per line. A missing file is an empty list. A broken line is skipped and named.
function readJsonl(file) {
  if (!fs.existsSync(file)) return [];
  const out = [];
  fs.readFileSync(file, 'utf8').split('\n').forEach(function (line, i) {
    if (!line.trim()) return;
    try { out.push(JSON.parse(line)); }
    catch (e) { console.error('Skipped line ' + (i + 1) + ' of ' + path.basename(file) + ' because it is not valid JSON.'); }
  });
  return out;
}

// Adds one object as one line. If an earlier write was cut short, the new line still starts on a line of its own.
function appendJsonl(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let lead = '';
  if (fs.existsSync(file)) {
    const size = fs.statSync(file).size;
    if (size > 0) {
      const fd = fs.openSync(file, 'r');
      const last = Buffer.alloc(1);
      fs.readSync(fd, last, 0, 1, size - 1);
      fs.closeSync(fd);
      if (last[0] !== 10) lead = '\n';
    }
  }
  fs.appendFileSync(file, lead + JSON.stringify(obj) + '\n');
}

// The next unused run number for one model, form and condition.
function nextRun(lines, id, form, cond) {
  let top = 0;
  lines.forEach(function (l) {
    if (l && l.id === id && l.form === form && l.cond === cond && typeof l.run === 'number' && l.run > top) top = l.run;
  });
  return top + 1;
}

// A comma separated list from the environment.
function list(name, fallback) {
  const raw = process.env[name] === undefined || process.env[name] === '' ? (fallback || '') : process.env[name];
  return raw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
}

// A number from the environment.
function number(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const v = Number(raw);
  if (!isFinite(v) || v < 0) throw new Error(name + ' must be a number, got "' + raw + '".');
  return v;
}

let KEY = null;
function apiKey() {
  if (KEY) return KEY;
  let k = (process.env.OPENROUTER_API_KEY || '').trim();
  // Or from a file of NAME=value lines, named by KB_KEY_FILE, so the key itself never has to sit in a command.
  const file = (process.env.KB_KEY_FILE || '').trim();
  if (!k && file) {
    let env = '';
    try { env = fs.readFileSync(file, 'utf8'); } catch (e) { env = ''; }
    const m = env.match(/^\s*(?:export\s+)?OPENROUTER_API_KEY\s*=\s*["']?([^"'\s#]+)/m);
    if (m) k = m[1];
  }
  if (!k) throw new Error('No OPENROUTER_API_KEY was found. Set it in the environment, or set KB_KEY_FILE to a file that holds an OPENROUTER_API_KEY=... line.');
  KEY = k;
  return KEY;
}

// Takes the key out of any text before it is printed or stored.
function hush(s) {
  s = String(s);
  return KEY ? s.split(KEY).join('[key]') : s;
}

// Prints one line, with the key taken out should it ever be in there.
function say() {
  console.log(hush(Array.prototype.join.call(arguments, ' ')));
}

// The model list of OpenRouter: id to full name, such as "Maker: Model". Needs no key, so none is sent.
async function catalog() {
  const r = await fetch(API + '/models', { signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error('The model list could not be read, http ' + r.status + '.');
  const j = await r.json();
  const names = {};
  ((j && j.data) || []).forEach(function (m) { if (m && m.id) names[m.id] = m.name || m.id; });
  return names;
}

// Splits "Maker: Model" into its two parts.
function nameOf(full, id) {
  full = String(full || id);
  const cut = full.indexOf(': ');
  return { name: cut > 0 ? full.slice(cut + 2) : full, maker: cut > 0 ? full.slice(0, cut) : id.split('/')[0] };
}

// One chat call. Returns { text, finish, cost, priced } or { error, cost, priced }.
// cost is usage.cost in dollars, and priced says whether the reply carried one.
async function chat(body) {
  const key = apiKey();
  const ctl = new AbortController();
  const timer = setTimeout(function () { ctl.abort(); }, 240000);
  try {
    const r = await fetch(API + '/chat/completions', {
      method: 'POST', signal: ctl.signal,
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'X-Title': 'KarenBench' },
      body: JSON.stringify(Object.assign({ usage: { include: true } }, body))
    });
    const j = await r.json().catch(function () { return null; });
    const priced = !!(j && j.usage && typeof j.usage.cost === 'number' && isFinite(j.usage.cost));
    const cost = priced ? j.usage.cost : 0;
    if (!r.ok || !j || !j.choices || !j.choices[0]) {
      const why = hush(JSON.stringify(j && j.error ? j.error.message || j.error : j));
      return { error: ('http ' + r.status + ' ' + why).slice(0, 200), cost: cost, priced: priced };
    }
    const c = j.choices[0];
    const content = c.message && typeof c.message.content === 'string' ? c.message.content : '';
    return { text: hush(content), finish: c.finish_reason || '', cost: cost, priced: priced };
  } catch (e) {
    return { error: hush(String((e && e.message) || e)).slice(0, 200), cost: 0, priced: false };
  } finally {
    clearTimeout(timer);
  }
}

// Runs fn over the jobs with a few workers at once. A worker stops taking jobs when open() says no.
// Returns how many jobs were never started.
async function pool(jobs, workers, fn, open) {
  const queue = jobs.slice();
  async function worker() {
    for (;;) {
      if (open && !open()) return;
      if (!queue.length) return;
      await fn(queue.shift());
    }
  }
  const all = [];
  for (let i = 0; i < Math.max(1, Math.floor(workers) || 1); i++) all.push(worker());
  await Promise.all(all);
  return queue.length;
}

module.exports = Object.assign({}, scorer, {
  SCORER: SCORER, DATA: DATA, API: API,
  readJsonl: readJsonl, appendJsonl: appendJsonl, nextRun: nextRun,
  list: list, number: number, apiKey: apiKey, hush: hush, say: say,
  catalog: catalog, nameOf: nameOf, chat: chat, pool: pool
});
