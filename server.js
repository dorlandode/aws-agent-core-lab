// Leaderboard API + static server for public/, one port, no dependencies.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = process.env.SCORES_FILE || path.join(__dirname, 'data', 'scores.json');
const MAX_NAME = 20;
const MAX_SCORE = 10000;
const TOP_N = 10;
const MAX_BODY = 8 * 1024;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8',
};

// ---- storage: all entries kept in memory, mirrored to disk atomically ----
function load() {
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('Could not read scores file, starting empty:', e.message);
    return [];
  }
}
let entries = load();

function save() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeFileSync(fd, JSON.stringify(entries)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, DATA_FILE);
}

function top() {
  return [...entries]
    .sort((a, b) => b.score - a.score || (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0))
    .slice(0, TOP_N);
}

// ---- validation ----
function validate(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return { error: 'Request body must be a JSON object with "name" and "score".' };
  if (typeof body.name !== 'string') return { error: 'Name is required and must be a string.' };
  const name = body.name.trim();
  if (!name) return { error: 'Name must not be empty.' };
  if ([...name].length > MAX_NAME) return { error: `Name must be at most ${MAX_NAME} characters.` };
  const s = body.score;
  if (typeof s !== 'number' || !Number.isInteger(s)) return { error: 'Score must be an integer.' };
  if (s < 0 || s > MAX_SCORE) return { error: `Score must be between 0 and ${MAX_SCORE}.` };
  return { name, score: s };
}

// ---- http ----
function send(res, status, obj, extra = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Request body too large.'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleApi(req, res) {
  if (req.method === 'GET') return send(res, 200, { scores: top() });
  if (req.method === 'POST') {
    let raw;
    try { raw = await readBody(req); } catch (e) { return send(res, e.status || 400, { error: e.message }); }
    let body;
    try { body = JSON.parse(raw); } catch { return send(res, 400, { error: 'Malformed JSON in request body.' }); }
    const v = validate(body);
    if (v.error) return send(res, 400, { error: v.error });
    const entry = { name: v.name, score: v.score, created_at: new Date().toISOString() };
    entries.push(entry);
    try { save(); } catch (e) {
      entries.pop();
      console.error('Failed to persist score:', e);
      return send(res, 500, { error: 'Could not save score, please try again.' });
    }
    return send(res, 201, { entry, scores: top() });
  }
  return send(res, 405, { error: 'Method not allowed.' }, { Allow: 'GET, POST' });
}

function serveStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed.' }, { Allow: 'GET, HEAD' });
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return send(res, 400, { error: 'Bad URL.' }); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(PUBLIC_DIR, rel);
  if (file !== PUBLIC_DIR && !file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 404, { error: 'Not found.' });
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, { error: 'Not found.' });
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size, 'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const pathname = req.url.split('?')[0];
  if (pathname === '/api/scores') return handleApi(req, res).catch((e) => { console.error(e); if (!res.headersSent) send(res, 500, { error: 'Internal server error.' }); });
  if (pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found.' });
  serveStatic(req, res);
});

server.listen(PORT, () => console.log(`Game + leaderboard on http://localhost:${PORT} (scores: ${DATA_FILE})`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
