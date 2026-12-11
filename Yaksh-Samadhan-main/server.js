// YAKSH Bug Tracker server (hardened)
const express = require('express'), Database = require('better-sqlite3'), bcrypt = require('bcryptjs'),
  cookie = require('cookie-parser'), multer = require('multer'), rate = require('express-rate-limit'),
  path = require('path'), fs = require('fs'), crypto = require('crypto');

const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const SECURE = process.env.HTTPS === '1';
if (!SECURE) console.warn('WARNING: HTTPS is not set to 1 - session cookie will be sent over plain HTTP. Use only for local testing.');

const db = new Database(process.env.DB_PATH || 'tracker.db');
db.pragma('journal_mode = WAL');
db.exec(`create table if not exists users(name text primary key,hash text,zone text,admin int);
create table if not exists docs(col text,id text,data text,primary key(col,id));
create table if not exists audit(at text,who text,bug text,change text);
create table if not exists sessions(sid text primary key,name text,exp int);
create table if not exists meta(k text primary key,v int)`);

const SESSION_MS = 12 * 3600e3;
const UP = path.resolve(process.env.UPLOAD_DIR || 'uploads'); fs.mkdirSync(UP, { recursive: true });

// Only these upload types are accepted. The stored extension comes from this table, never from the user's file name.
const MIME = {
  'image/jpeg': { ext: '.jpg', magic: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: '.png', magic: b => b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/gif': { ext: '.gif', magic: b => b.slice(0, 4).toString('latin1') === 'GIF8' },
  'image/webp': { ext: '.webp', magic: b => b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP' },
  'video/mp4': { ext: '.mp4', magic: b => b.slice(4, 8).toString('latin1') === 'ftyp' },
  'video/quicktime': { ext: '.mov', magic: b => b.slice(4, 8).toString('latin1') === 'ftyp' || ['moov', 'mdat', 'wide', 'free'].includes(b.slice(4, 8).toString('latin1')) },
  'video/webm': { ext: '.webm', magic: b => b.slice(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) },
};
const upload = multer({
  storage: multer.diskStorage({ destination: UP, filename: (q, f, cb) => cb(null, crypto.randomUUID() + MIME[f.mimetype].ext) }),
  limits: { fileSize: 50e6, files: 1, fields: 5 },
  fileFilter: (q, f, cb) => cb(null, !!MIME[f.mimetype]),
});

const app = express();
app.disable('x-powered-by');
// Only trust X-Forwarded-For when actually behind a reverse proxy (set TRUST_PROXY=1), otherwise anyone can fake their IP.
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
app.use((q, r, n) => {
  r.set({
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
    'Cross-Origin-Opener-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  });
  if (SECURE) r.set('Strict-Transport-Security', 'max-age=31536000');
  n();
});
app.use(express.json({ limit: '1mb' }), cookie());

const audit = (who, bug, change) => db.prepare('insert into audit values(?,?,?,?)').run(new Date().toISOString(), who, bug, typeof change === 'string' ? change : JSON.stringify(change));
db.prepare('delete from sessions where exp<?').run(Date.now());

const auth = (q, r, n) => {
  const s = db.prepare('select * from sessions where sid=?').get(String(q.cookies.sid || ''));
  const u = s && s.exp > Date.now() && db.prepare('select * from users where name=?').get(s.name);
  if (!u) return r.status(401).json({ error: 'login' });
  q.u = u; q.sid = s.sid; n();
};
const adminOnly = (q, r, n) => q.u.admin ? n() : r.status(403).json({ error: 'Super Admin only' });

// Throttle per username (so one office behind a shared IP is not locked out together) and per IP.
const loginByUser = rate({ windowMs: 15 * 60e3, limit: 10, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false,
  keyGenerator: q => 'u:' + String((q.body || {}).name || '').toLowerCase().trim(), message: { error: 'Too many attempts for this user. Try again in 15 minutes.' } });
const loginByIp = rate({ windowMs: 15 * 60e3, limit: 100, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } });
const DUMMY = bcrypt.hashSync('dummy-password-for-timing', 12);

app.post('/api/login', loginByIp, loginByUser, (q, r) => {
  const name = String(q.body.name || '').toLowerCase().trim();
  const u = db.prepare('select * from users where name=?').get(name);
  const okPw = bcrypt.compareSync(String(q.body.password || ''), u ? u.hash : DUMMY); // same work whether or not the user exists
  if (!u || !okPw) return r.status(401).json({ error: 'Invalid username or password' });
  const sid = crypto.randomBytes(32).toString('hex');
  db.prepare('insert into sessions values(?,?,?)').run(sid, u.name, Date.now() + SESSION_MS);
  audit(u.name, '', 'login from ' + q.ip);
  r.cookie('sid', sid, { httpOnly: true, sameSite: 'strict', secure: SECURE, maxAge: SESSION_MS, path: '/' });
  r.json({ ok: 1 });
});
app.post('/api/logout', auth, (q, r) => { db.prepare('delete from sessions where sid=?').run(q.sid); r.clearCookie('sid', { path: '/' }); r.json({ ok: 1 }) });
app.get('/api/me', auth, (q, r) => r.json({ id: q.u.name, zone: q.u.zone, admin: !!q.u.admin }));
app.get('/api/config', (q, r) => r.json(CFG));

const ok = (q, r, n) => {
  if (!['bugs', 'status'].includes(q.params.col) || (q.params.id && !/^[a-z0-9]{3,30}$/.test(q.params.id))) return r.status(400).json({ error: 'bad request' });
  n();
};
const str = (v, n) => String(v ?? '').slice(0, n);
const oneOf = (v, list, def) => list.includes(v) ? v : def;
const getDoc = (col, id) => { const x = db.prepare('select data from docs where col=? and id=?').get(col, id); return x ? JSON.parse(x.data) : null };
const putDoc = (col, id, d) => db.prepare('insert or replace into docs values(?,?,?)').run(col, id, JSON.stringify(d));
const nextNo = db.transaction(() => {
  let v = (db.prepare("select v from meta where k='seq'").get() || {}).v;
  if (v == null) v = db.prepare("select count(*) c from docs where col='bugs'").get().c;
  v++; db.prepare("insert or replace into meta values('seq',?)").run(v); return v;
});

// One-time upgrade for databases from the old version: give every existing bug a permanent number, oldest first.
db.transaction(() => {
  const rows = db.prepare("select id,data from docs where col='bugs'").all().map(x => ({ id: x.id, d: JSON.parse(x.data) }));
  if (!rows.some(x => !x.d.no)) return;
  rows.sort((a, b) => (a.d.createdAt || '').localeCompare(b.d.createdAt || ''));
  let max = Math.max(0, ...rows.map(x => x.d.no || 0));
  for (const x of rows) if (!x.d.no) { x.d.no = ++max; putDoc('bugs', x.id, x.d) }
  db.prepare("insert or replace into meta values('seq',?)").run(max);
})();

app.get('/api/db/:col', auth, ok, (q, r) => r.json(db.prepare('select id,data from docs where col=?').all(q.params.col).map(x => ({ id: x.id, ...JSON.parse(x.data) }))));

app.put('/api/db/:col/:id', auth, ok, (q, r) => {
  const { col, id } = q.params, b = q.body || {}, now = new Date().toISOString();
  if (col === 'status') {
    if (!q.u.admin) return r.status(403).json({ error: 'Super Admin only' });
    if (!getDoc('bugs', id)) return r.status(404).json({ error: 'bug not found' });
    const prev = getDoc('status', id) || {};
    const status = oneOf(b.status, CFG.statuses, null);
    if (!status) return r.status(400).json({ error: 'bad status' });
    let mergedInto = str(b.mergedInto, 30);
    if (mergedInto) {
      if (mergedInto === id || !getDoc('bugs', mergedInto) || (getDoc('status', mergedInto) || {}).mergedInto) return r.status(400).json({ error: 'bad merge target' });
      if (db.prepare("select 1 from docs where col='status' and json_extract(data,'$.mergedInto')=?").get(id)) return r.status(400).json({ error: 'other bugs are merged into this one; unmerge them first' });
    }
    const d = {
      status, priority: oneOf(b.priority, CFG.priorities, '—'), note: str(b.note, 500), mergedInto, updatedAt: now,
      resolvedAt: status === 'Completed' ? (prev.resolvedAt || now) : '', // decided by the server, not the browser
    };
    putDoc('status', id, d); audit(q.u.name, id, d);
    return r.json({ ok: 1 });
  }
  const old = getDoc('bugs', id);
  if (old && !q.u.admin) return r.status(403).json({ error: 'Only Super Admin can edit' });
  const d = {
    title: str(b.title, 200).trim(), desc: str(b.desc, 5000).trim(),
    module: oneOf(b.module, CFG.modules, 'Other'), severity: oneOf(b.severity, CFG.severities, 'Medium'),
    zone: q.u.admin ? oneOf(b.zone, CFG.zones, (old || {}).zone || CFG.zones[0]) : q.u.zone,
    by: (old || {}).by || q.u.name, createdAt: (old || {}).createdAt || now, no: (old || {}).no,
    media: (Array.isArray(b.media) ? b.media : []).slice(0, 10)
      .filter(m => m && /^\/uploads\/[0-9a-f-]{36}\.(jpg|png|gif|webp|mp4|mov|webm)$/.test(m.url || '') && fs.existsSync(path.join(UP, path.basename(m.url))))
      .map(m => ({ id: str(m.id, 80), url: m.url, type: /\.(mp4|mov|webm)$/.test(m.url) ? 'video' : 'image' })),
  };
  if (!d.title || !d.desc) return r.status(400).json({ error: 'title and description required' });
  if (!d.no) d.no = nextNo();
  putDoc('bugs', id, d);
  audit(q.u.name, id, old ? 'edited' : 'created');
  r.json({ ok: 1, no: d.no });
});

app.delete('/api/db/:col/:id', auth, adminOnly, ok, (q, r) => {
  const { col, id } = q.params;
  if (col === 'bugs') {
    const bug = getDoc('bugs', id);
    db.transaction(() => {
      // Un-merge any duplicates pointing at this bug, so they don't disappear from every list.
      for (const x of db.prepare("select id,data from docs where col='status' and json_extract(data,'$.mergedInto')=?").all(id)) {
        const d = JSON.parse(x.data); d.mergedInto = ''; putDoc('status', x.id, d);
      }
      db.prepare('delete from docs where col in (\'bugs\',\'status\') and id=?').run(id);
    })();
    if (bug) {
      for (const m of bug.media || []) { // remove attached files no other bug uses
        const used = db.prepare("select 1 from docs where col='bugs' and data like ?").get('%' + m.url + '%');
        if (!used) fs.rm(path.join(UP, path.basename(m.url)), { force: true }, () => {});
      }
      audit(q.u.name, id, 'deleted: ' + JSON.stringify({ no: bug.no, title: bug.title, zone: bug.zone, by: bug.by }));
    }
  } else db.prepare('delete from docs where col=? and id=?').run(col, id);
  r.json({ ok: 1 });
});

const uploadLimit = rate({ windowMs: 60 * 60e3, limit: 60, keyGenerator: q => 'up:' + q.u.name, message: { error: 'Upload limit reached, try again later' } });
app.post('/api/upload', auth, uploadLimit, upload.single('file'), (q, r) => {
  if (!q.file) return r.status(400).json({ error: 'Only JPG/PNG/GIF/WebP images or MP4/MOV/WebM videos, up to 50 MB' });
  const fd = fs.openSync(q.file.path, 'r'), head = Buffer.alloc(16); fs.readSync(fd, head, 0, 16, 0); fs.closeSync(fd);
  if (!MIME[q.file.mimetype].magic(head)) { fs.rmSync(q.file.path, { force: true }); return r.status(400).json({ error: 'File content does not match its type' }) }
  r.json({ id: q.file.filename, url: '/uploads/' + q.file.filename });
});
app.get('/api/audit', auth, adminOnly, (q, r) => r.json(db.prepare('select * from audit order by at desc limit 500').all()));

// Uploaded files: logged-in users only, and the browser is told never to run anything inside them.
app.use('/uploads', auth, (q, r, n) => { r.set({ 'Content-Security-Policy': "default-src 'none'; img-src 'self'; media-src 'self'; sandbox", 'Cache-Control': 'private, max-age=86400' }); n() },
  express.static(UP, { index: false, dotfiles: 'deny' }));
app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }));

// Never send stack traces to the browser.
app.use((e, q, r, n) => {
  if (e instanceof multer.MulterError) return r.status(400).json({ error: e.code === 'LIMIT_FILE_SIZE' ? 'File larger than 50 MB' : 'Bad upload' });
  if (e.type === 'entity.parse.failed' || e.type === 'entity.too.large') return r.status(400).json({ error: 'bad request' });
  console.error(e); r.status(500).json({ error: 'server error' });
});

setInterval(() => db.prepare('delete from sessions where exp<?').run(Date.now()), 3600e3).unref();
app.listen(process.env.PORT || 3000, process.env.HOST || '0.0.0.0', () => console.log('YAKSH tracker on port ' + (process.env.PORT || 3000)));
