/**
 * The haiku organizer's server: static files, a small JSON API, and a
 * JSON file for storage. No dependencies beyond Node itself.
 *
 *   npm run dev     development: setup routes on, listening on this
 *                   machine only
 *   npm start       the same app with the setup routes off
 *
 * The setup routes (`/dev/reset` and `/dev/sign-in`) are what the
 * journeys' setup adapter calls. They delete data and sign people in
 * without a password, so they are locked twice: `HAIKU_DEV=1` has to be
 * set, AND the server has to be listening on a loopback address. A
 * setting can be left on by mistake; a server reachable from outside
 * can't pass the second check.
 */
import { createServer } from 'node:http';
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  createReadStream,
  statSync,
} from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkHaiku } from './public/syllables.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, 'public');
const SEED = path.join(here, 'data', 'seed.json');
const DB = path.join(here, 'data', 'db.json');
const PORT = Number(process.env.PORT || 4321);
const HOST = process.env.HOST || '127.0.0.1';
const DEV_FLAG = process.env.HAIKU_DEV === '1';

const SEASONS = ['spring', 'summer', 'autumn', 'winter', 'none'];
const MAX_LINE = 80;

/* ---------------- storage ---------------- */

function load() {
  if (!existsSync(DB)) reset();
  return JSON.parse(readFileSync(DB, 'utf8'));
}

function save(db) {
  writeFileSync(DB, JSON.stringify(db, null, 2));
}

function reset() {
  mkdirSync(path.dirname(DB), { recursive: true });
  writeFileSync(DB, readFileSync(SEED, 'utf8'));
  sessions.clear();
}

/* ---------------- sessions ---------------- */

const sessions = new Map();

function startSession(res, email) {
  const token = randomBytes(24).toString('hex');
  sessions.set(token, email);
  res.setHeader('Set-Cookie',
    `sid=${token}; HttpOnly; SameSite=Lax; Path=/`);
}

function currentUser(req) {
  const match = /(?:^|;\s*)sid=([a-f0-9]+)/.exec(req.headers.cookie || '');
  return match ? sessions.get(match[1]) ?? null : null;
}

/* ---------------- helpers ---------------- */

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function newId(prefix) {
  return prefix + randomBytes(6).toString('hex');
}

/** What the client sees of a haiku: its own fields plus the check. */
function present(haiku) {
  const { follows, counts } = checkHaiku(haiku.lines);
  return { ...haiku, follows, counts };
}

/** Three lines, none empty, none too long; a known season. */
function validate(body) {
  if (!body || !Array.isArray(body.lines) || body.lines.length !== 3) {
    return 'A haiku has three lines.';
  }
  const lines = body.lines.map((l) => String(l ?? '').trim());
  if (lines.some((l) => l === '')) return 'Write all three lines.';
  if (lines.some((l) => l.length > MAX_LINE)) {
    return `Each line can be up to ${MAX_LINE} characters.`;
  }
  const season = body.season ?? 'none';
  if (!SEASONS.includes(season)) return 'Choose a season from the list.';
  return { lines, season };
}

function isLoopback(address) {
  return address === '127.0.0.1' || address === '::1' ||
    address === '::ffff:127.0.0.1';
}

function devRoutesAllowed(server) {
  return DEV_FLAG && isLoopback(server.address()?.address);
}

/* ---------------- routes ---------------- */

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const method = req.method;

  // Setup routes, for the journeys' setup adapter only.
  if (parts[0] === 'dev') {
    if (!devRoutesAllowed(server)) return send(res, 404, { error: 'Not found' });
    if (method === 'POST' && parts[1] === 'reset') {
      reset();
      return send(res, 200, { ok: true });
    }
    if (method === 'POST' && parts[1] === 'sign-in') {
      const body = await readBody(req);
      const db = load();
      if (!db.users.some((u) => u.email === body?.email)) {
        return send(res, 404, { error: `No account for ${body?.email}` });
      }
      startSession(res, body.email);
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'Not found' });
  }

  if (parts[0] !== 'api') return false;
  const route = parts.slice(1);

  if (method === 'POST' && route[0] === 'login') {
    const body = await readBody(req);
    const user = load().users.find((u) =>
      u.email === body?.email && u.password === body?.password);
    if (!user) {
      return send(res, 401, { error: 'That email and password don\'t match.' });
    }
    startSession(res, user.email);
    return send(res, 200, { email: user.email, name: user.name });
  }

  if (method === 'POST' && route[0] === 'logout') {
    res.setHeader('Set-Cookie', 'sid=; Max-Age=0; Path=/');
    return send(res, 200, { ok: true });
  }

  // Anyone may read a shared haiku.
  if (method === 'GET' && route[0] === 'shared' && route[1]) {
    const all = load().haikus;
    const haiku = all.find((h) => h.shareId === route[1]);
    if (!haiku) {
      // A link that worked once says so, rather than looking mistyped.
      const stopped = all.some((h) => h.pastShareIds?.includes(route[1]));
      return stopped
        ? send(res, 410, { error: 'This haiku isn\'t shared any more.' })
        : send(res, 404, { error: 'There\'s no haiku at this link.' });
    }
    const { lines, season } = haiku;
    return send(res, 200, { lines, season });
  }

  const email = currentUser(req);
  if (!email) return send(res, 401, { error: 'Sign in first.' });

  if (method === 'GET' && route[0] === 'me') {
    const user = load().users.find((u) => u.email === email);
    return send(res, 200, { email: user.email, name: user.name });
  }

  if (route[0] !== 'haikus') return send(res, 404, { error: 'Not found' });

  const db = load();
  const mine = db.haikus.filter((h) => h.owner === email);

  if (method === 'GET' && !route[1]) {
    const season = url.searchParams.get('season');
    const list = mine
      .filter((h) => !season || season === 'all' || h.season === season)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return send(res, 200, list.map(present));
  }

  if (method === 'POST' && !route[1]) {
    const valid = validate(await readBody(req));
    if (typeof valid === 'string') return send(res, 400, { error: valid });
    const now = new Date().toISOString();
    const haiku = {
      id: newId('h'),
      owner: email,
      ...valid,
      shareId: null,
      pastShareIds: [],
      createdAt: now,
      updatedAt: now,
    };
    db.haikus.push(haiku);
    save(db);
    return send(res, 201, present(haiku));
  }

  const haiku = mine.find((h) => h.id === route[1]);
  if (!haiku) return send(res, 404, { error: 'No such haiku' });

  if (method === 'GET' && !route[2]) return send(res, 200, present(haiku));

  if (method === 'PUT' && !route[2]) {
    const valid = validate(await readBody(req));
    if (typeof valid === 'string') return send(res, 400, { error: valid });
    Object.assign(haiku, valid, { updatedAt: new Date().toISOString() });
    save(db);
    return send(res, 200, present(haiku));
  }

  if (method === 'DELETE' && !route[2]) {
    db.haikus = db.haikus.filter((h) => h !== haiku);
    save(db);
    return send(res, 200, { ok: true });
  }

  if (route[2] === 'share' && method === 'POST') {
    if (!haiku.shareId) haiku.shareId = randomBytes(5).toString('hex');
    save(db);
    return send(res, 200, present(haiku));
  }

  if (route[2] === 'share' && method === 'DELETE') {
    if (haiku.shareId) {
      haiku.pastShareIds = [...(haiku.pastShareIds ?? []), haiku.shareId];
    }
    haiku.shareId = null;
    save(db);
    return send(res, 200, present(haiku));
  }

  return send(res, 404, { error: 'Not found' });
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt; charset=utf-8',
};

/**
 * The part of a file a `Range` header asks for, as `{ start, end }`;
 * null to send all of it; or 'unsatisfiable' when it starts past the end.
 */
function readRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!match || (!match[1] && !match[2])) return null;
  // `bytes=-500` is the last 500 bytes.
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end ? 'unsatisfiable' : { start, end };
}

/**
 * A file from public/, or the page itself for any other address, whose
 * router works out what to show.
 *
 * Answers requests for part of a file, because a browser asks for a
 * video that way: Safari won't play one from a server that can't, and
 * no browser can skip ahead in it.
 */
function serveStatic(req, res, pathname) {
  const file = path.join(PUBLIC, path.normalize(pathname));
  const inside = file.startsWith(PUBLIC + path.sep);
  const found = inside && Boolean(path.extname(file)) && existsSync(file);
  // A missing tutorial file is missing, not a page to show.
  if (!found && pathname.startsWith('/tutorials/')) return send(res, 404, { error: 'Not found' });

  const target = found ? file : path.join(PUBLIC, 'index.html');
  const { size } = statSync(target);
  const range = readRange(req.headers.range, size);
  if (range === 'unsatisfiable') {
    res.writeHead(416, { 'Content-Range': `bytes */${size}` });
    return res.end();
  }
  const { start, end } = range ?? { start: 0, end: size - 1 };
  res.writeHead(range ? 206 : 200, {
    'Content-Type': TYPES[path.extname(target)] || 'application/octet-stream',
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
    ...(range && { 'Content-Range': `bytes ${start}-${end}/${size}` }),
  });
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(target, { start, end });
  // The browser drops a video request whenever it has enough.
  res.on('close', () => stream.destroy());
  stream.on('error', () => res.destroy());
  return stream.pipe(res);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    const handled = await api(req, res, url);
    if (handled === false) serveStatic(req, res, url.pathname);
  } catch (err) {
    console.error(err);
    send(res, 500, { error: 'Something went wrong.' });
  }
});

server.listen(PORT, HOST, () => {
  const dev = devRoutesAllowed(server) ? 'on' : 'off';
  console.log(`Haiku organizer on http://${HOST}:${PORT} (setup routes ${dev})`);
});
