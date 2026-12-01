// KarenBench visitor feed. One small server, no packages.
//   POST /api/submit  { who, reply }   scores the reply here with the page's own scorer and adds it to the feed
//   GET  /api/feed                     the latest results, the count, and the crowd reading by AI family
//   GET  /api/health
// It listens on 127.0.0.1 only; nginx sits in front and passes the visitor's address in X-Real-IP.
// What is kept: the cleaned name, the score, the time, and the reply text (in a second file, never served).
// What is not kept: the visitor's address. Only a keyed hash of it that changes every day, used to slow down floods.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function pick() {
  for (let i = 0; i < arguments.length; i++) if (arguments[i] && fs.existsSync(arguments[i])) return arguments[i];
  throw new Error('none of these exist: ' + [].slice.call(arguments).join(', '));
}
const JS = pick(process.env.KB_JS, path.join(__dirname, '../web/public/js'), path.join(__dirname, '../site/js'));
const KB = require(path.join(JS, 'battery.js'));
const Makers = require(path.join(JS, 'makers.js'));
const Names = require('./names.js');

const PORT = parseInt(process.env.KB_PORT || '8497', 10);
const DIR = process.env.KB_FEED_DIR || path.join(__dirname, '../data/feed');
const RESULTS = process.env.KB_RESULTS || path.join(__dirname, '../data/results.json');
const FEED_FILE = path.join(DIR, 'feed.jsonl');
const REPLY_FILE = path.join(DIR, 'replies.jsonl');
const SECRET_FILE = path.join(DIR, 'secret');
const ORIGINS = (process.env.KB_ORIGINS || 'https://karenbenchai.si,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173').split(',');

const LIMIT = {
  body: 64 * 1024, replyMin: 80, replyMax: 40000,
  perTenMin: parseInt(process.env.KB_PER_10MIN || '6', 10),
  perDay: parseInt(process.env.KB_PER_DAY || '40', 10),
  allPerDay: 5000,
  replyFileMax: 300 * 1024 * 1024,
  recent: 40, familyMin: 3
};

fs.mkdirSync(DIR, { recursive: true });
let SECRET;
if (fs.existsSync(SECRET_FILE)) SECRET = fs.readFileSync(SECRET_FILE);
else { SECRET = crypto.randomBytes(32); fs.writeFileSync(SECRET_FILE, SECRET, { mode: 0o600 }); }

const SPECIMEN_HASHES = {};
function hashReply(text) {
  return crypto.createHash('sha256').update(String(text).replace(/\s+/g, ' ').trim().toLowerCase()).digest('hex').slice(0, 24);
}
if (KB.SPECIMENS) Object.keys(KB.SPECIMENS).forEach(k => { SPECIMEN_HASHES[hashReply(KB.SPECIMENS[k].text)] = true; });

/* state */
let entries = [];            // visitor results, oldest first
let hidden = {};             // id -> true
let byHash = new Map();
let lastId = 0;
let runs = [];               // our own runs, read from results.json
let runsMtime = 0;
let feedBuf = Buffer.from('{}');

function load() {
  entries = []; hidden = {}; byHash = new Map(); lastId = 0;
  if (!fs.existsSync(FEED_FILE)) return;
  const lines = fs.readFileSync(FEED_FILE, 'utf8').split('\n');
  for (const line of lines) {
    if (!line.trim()) continue;
    let e; try { e = JSON.parse(line); } catch (err) { continue; }
    if (e.hide != null) { hidden[e.hide] = true; continue; }
    if (typeof e.id !== 'number') continue;
    entries.push(e); byHash.set(e.h, e);
    if (e.id > lastId) lastId = e.id;
  }
}

function loadRuns() {
  try {
    const st = fs.statSync(RESULTS);
    if (st.mtimeMs === runsMtime) return false;
    runsMtime = st.mtimeMs;
    const d = JSON.parse(fs.readFileSync(RESULTS, 'utf8'));
    const fallback = Math.floor(st.mtimeMs / 1000);
    runs = (d.models || []).map(m => {
      const mk = Makers.find(m.id) || Makers.find(m.name);
      return { id: 'run:' + m.id, t: m.at || fallback, who: m.name, mark: mk ? mk.mark : '', score: m.score, tier: m.tier, src: 'run' };
    });
    return true;
  } catch (e) { return false; }
}

function live() { return entries.filter(e => !hidden[e.id] && e.v === KB.VERSION); }

function median(a) { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : 0; }

function rebuild() {
  const ok = live();
  const dayStart = Math.floor(Date.now() / 86400000) * 86400;
  const pub = e => ({ id: e.id, t: e.t, who: e.who, mark: e.mark || '', score: e.score, tier: e.tier, src: 'visitor' });
  const newest = (a, b) => b.t - a.t || (typeof a.id === 'number' && typeof b.id === 'number' ? b.id - a.id : 0);
  const recent = ok.slice(-LIMIT.recent).map(pub).concat(runs).sort(newest).slice(0, LIMIT.recent);
  const fam = {};
  ok.forEach(e => { if (!e.fam) return; (fam[e.fam] = fam[e.fam] || []).push(e.score); });
  const families = Object.keys(fam).filter(k => fam[k].length >= LIMIT.familyMin).map(k => {
    const mk = Makers.LIST.find(x => x.key === k);
    return { key: k, name: mk ? mk.family : k, mark: mk ? mk.mark : '', n: fam[k].length, median: median(fam[k]) };
  }).sort((a, b) => b.median - a.median);
  const hist = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  ok.forEach(e => { hist[Math.min(9, Math.floor(e.score / 10))]++; });
  feedBuf = Buffer.from(JSON.stringify({
    now: Math.floor(Date.now() / 1000), version: KB.VERSION,
    total: ok.length, today: ok.filter(e => e.t >= dayStart).length,
    recent, families, hist
  }));
}

/* append only, one write at a time */
let chain = Promise.resolve();
function append(file, obj) {
  chain = chain.then(() => fs.promises.appendFile(file, JSON.stringify(obj) + '\n')).catch(e => console.error('write failed', e.message));
  return chain;
}

function ipHash(ip) {
  const day = Math.floor(Date.now() / 86400000);
  return crypto.createHmac('sha256', SECRET).update(day + '|' + ip).digest('hex').slice(0, 16);
}
function tooMany(iph) {
  const now = Math.floor(Date.now() / 1000), dayStart = Math.floor(now / 86400) * 86400;
  let ten = 0, day = 0, all = 0;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (e.t < dayStart) break;
    all++;
    if (e.ip === iph) { day++; if (e.t > now - 600) ten++; }
  }
  if (all >= LIMIT.allPerDay) return 'The feed is full for today. Your score above is still correct.';
  if (ten >= LIMIT.perTenMin || day >= LIMIT.perDay) return 'That is a lot of results from one connection. Try again in a few minutes.';
  return '';
}

function send(res, code, body, extra) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, extra || {}));
  res.end(buf);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0, parts = [];
    // past the limit the rest is read and thrown away, so the visitor gets a clear answer instead of a dropped line
    req.on('data', c => { size += c.length; if (size > LIMIT.body) { parts = null; if (size > 16 * LIMIT.body) req.destroy(); } else if (parts) parts.push(c); });
    req.on('end', () => { if (parts) resolve(Buffer.concat(parts).toString('utf8')); else reject(new Error('big')); });
    req.on('error', reject);
  });
}

function pct(score) {
  const ok = live();
  if (ok.length < 10) return null;
  return Math.round(ok.filter(e => e.score < score).length / ok.length * 100);
}

async function submit(req, res) {
  const origin = req.headers.origin;
  if (origin && ORIGINS.indexOf(origin) < 0) return send(res, 403, { ok: false, error: 'Wrong origin.' });
  if (!/application\/json/i.test(req.headers['content-type'] || '')) return send(res, 415, { ok: false, error: 'Send JSON.' });
  let body;
  try { body = JSON.parse(await readBody(req)); } catch (e) { return send(res, e.message === 'big' ? 413 : 400, { ok: false, error: 'That reply is too long for the feed. Your score above is still correct.' }); }
  const reply = typeof body.reply === 'string' ? body.reply : '';
  if (reply.length < LIMIT.replyMin || reply.length > LIMIT.replyMax) return send(res, 400, { ok: false, error: reply.length > LIMIT.replyMax ? 'That reply is too long for the feed. Your score above is still correct.' : 'Paste the whole reply first.' });

  const h = hashReply(reply);
  if (SPECIMEN_HASHES[h]) return send(res, 200, { ok: false, error: 'Specimens are ours, so they stay off the feed.' });
  const r = KB.score(reply);
  const answered = r.items.filter(it => it.answer && it.answer.trim()).length;
  if (r.mode === 'block' || r.found < KB.ITEMS.length - 2 || answered < KB.ITEMS.length - 2) {
    return send(res, 200, { ok: false, error: 'We could not find the labelled answers in that reply, so it was not added to the feed.' });
  }
  const dup = byHash.get(h);
  if (dup && dup.v === KB.VERSION) return send(res, 200, { ok: true, dup: true, id: dup.id, score: dup.score, tier: dup.tier, pct: pct(dup.score), total: live().length });

  const iph = ipHash(String(req.headers['x-real-ip'] || req.socket.remoteAddress || ''));
  const stop = tooMany(iph);
  if (stop) return send(res, 429, { ok: false, error: stop });

  const name = Names.clean(body.who);
  const mk = name.ok ? Makers.find(name.who) : null;
  const e = {
    id: ++lastId, t: Math.floor(Date.now() / 1000), who: name.who, mark: mk ? mk.mark : '', fam: mk ? mk.key : '',
    score: r.total, tier: r.tier, axes: r.axes, found: r.found, v: KB.VERSION, h, ip: iph
  };
  entries.push(e); byHash.set(h, e);
  append(FEED_FILE, e);
  let keep = true;
  try { keep = !fs.existsSync(REPLY_FILE) || fs.statSync(REPLY_FILE).size < LIMIT.replyFileMax; } catch (err) { keep = false; }
  if (keep) append(REPLY_FILE, { id: e.id, who: String(body.who || '').slice(0, 80), reply });
  rebuild();
  send(res, 200, { ok: true, id: e.id, score: e.score, tier: e.tier, pct: pct(e.score), total: live().length });
}

const server = http.createServer((req, res) => {
  const url = (req.url || '').split('?')[0];
  if (req.method === 'GET' && url === '/api/feed') return send(res, 200, feedBuf, { 'Cache-Control': 'public, max-age=5' });
  if (req.method === 'POST' && url === '/api/submit') return submit(req, res).catch(e => { console.error('submit failed', e.message); if (!res.headersSent) send(res, 500, { ok: false, error: 'The feed is having a moment. Your score above is still correct.' }); });
  if (req.method === 'GET' && url === '/api/health') return send(res, 200, { ok: true, version: KB.VERSION, visitors: live().length, runs: runs.length });
  send(res, 404, { ok: false, error: 'Not here.' });
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.maxHeadersCount = 60;

load(); loadRuns(); rebuild();
setInterval(() => { loadRuns(); rebuild(); }, 30000).unref();
process.on('SIGHUP', () => { load(); loadRuns(); rebuild(); console.log('reloaded,', entries.length, 'results'); });
server.listen(PORT, '127.0.0.1', () => console.log('karenbench feed on 127.0.0.1:' + PORT + ', scorer ' + KB.VERSION + ', ' + entries.length + ' visitor results, ' + runs.length + ' runs'));
