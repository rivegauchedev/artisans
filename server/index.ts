import { readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { homedir } from 'node:os';
import path from 'node:path';
import type { FolderInfo, Settings, SetupInfo, Snapshot } from '../shared/types.ts';
import { buildSnapshot } from './building.ts';
import { expand, inside, tilde } from './paths.ts';
import { findFolders, readSessions } from './reader.ts';
import { cleanSettings, Store } from './store.ts';

const dev = process.argv.includes('--dev');
const port = Number(process.env.PORT) || 4600;
const project = path.resolve(import.meta.dirname, '..');
const dist = path.join(project, 'dist');
const store = new Store(process.env.ARTISANS_CONFIG || undefined);
const clients = new Set<ServerResponse>();
let latest = '';

function read(settings: Settings) {
  return readSessions(settings.folders.map(expand), { napMinutes: settings.napMinutes });
}

function refresh(): void {
  const { settings } = store.data;
  const { snapshot, castChanged } = buildSnapshot(settings ? read(settings) : [], store.data);
  if (castChanged) store.save();
  const next = JSON.stringify(snapshot);
  if (next === latest) return;
  latest = next;
  for (const res of clients) res.write(`data: ${latest}\n\n`);
}

function setupInfo(): SetupInfo {
  const found = findFolders();
  const roots = ['Documents/Dev', 'Dev', 'dev', 'Developer', 'Projects', 'projects', 'Code', 'code', 'src']
    .map((n) => path.join(homedir(), n))
    .filter((p) => statSync(p, { throwIfNoEntry: false })?.isDirectory());
  const settings = store.data.settings ?? { folders: [tilde(found[0]!)], roots: roots.slice(0, 1).map(tilde), napMinutes: 30, hideDays: 3 };
  const all = [...new Set([...found, ...settings.folders.map(expand)])];
  return { firstRun: !store.data.settings, settings, found: all.map((p) => folderInfo(p, p === found[0])) };
}

function folderInfo(folder: string, isDefault = false): FolderInfo {
  return { path: tilde(folder), sessions: readSessions([folder], { napMinutes: 30 }).length, isDefault };
}

function preview(raw: unknown): Snapshot {
  const settings = cleanSettings(raw);
  return buildSnapshot(read(settings), structuredClone({ ...store.data, settings })).snapshot;
}

function setOrClear(map: Record<string, string>, key: string, value: string): void {
  if (value) map[key] = value;
  else delete map[key];
}

const posts: Record<string, (body: any) => unknown> = {
  '/api/preview': preview,
  '/api/settings': (body) => {
    const settings = cleanSettings(body);
    if (!settings.folders.length) throw new BadRequest('Pick at least one Claude folder.');
    for (const p of settings.folders) if (!statSync(expand(p), { throwIfNoEntry: false })?.isDirectory()) throw new BadRequest(`${p} is not a folder.`);
    store.data.settings = { ...settings, folders: settings.folders.map((p) => tilde(expand(p))), roots: settings.roots.map((p) => tilde(expand(p))) };
    store.save();
    refresh();
  },
  '/api/folder': (body) => {
    const p = expand(text(body?.path));
    if (!statSync(p, { throwIfNoEntry: false })?.isDirectory()) throw new BadRequest(`${tilde(p)} is not a folder.`);
    return folderInfo(p);
  },
  '/api/rename': (body) => {
    setOrClear(store.data.names, text(body?.id), typeof body?.name === 'string' ? body.name.trim().slice(0, 80) : '');
    store.save();
    refresh();
  },
  '/api/seat': (body) => {
    const table = text(body?.tableId);
    setOrClear(store.data.seats, text(body?.sessionId), table.startsWith('lone:') ? '' : table);
    store.save();
    refresh();
  },
};

class BadRequest extends Error {}

function text(v: unknown): string {
  if (typeof v !== 'string' || !v.trim() || v.length > 4096 || v === '__proto__') throw new BadRequest('Missing value.');
  return v.trim();
}

const origins = [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
if (process.env.ARTISANS_ORIGIN) origins.push(new URL(process.env.ARTISANS_ORIGIN).origin);

/** Only answer this computer and ARTISANS_ORIGIN, so another website cannot read or change anything. */
function isAllowed(req: IncomingMessage): boolean {
  const { host, origin } = req.headers;
  return origins.some((o) => new URL(o).host === host) && (!origin || origins.includes(origin));
}

function json(res: ServerResponse, code: number, value: unknown): void {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(value ?? { ok: true }));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new BadRequest('Send JSON.');
  let body = '';
  for await (const chunk of req.setEncoding('utf8')) {
    body += chunk;
    if (body.length > 100_000) throw new BadRequest('Too large.');
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new BadRequest('Not valid JSON.');
  }
}

async function api(req: IncomingMessage, res: ServerResponse, url: string): Promise<void> {
  if (req.method === 'GET' && url === '/api/events') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(`retry: 2000\ndata: ${latest}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.method === 'GET' && url === '/api/setup') return json(res, 200, setupInfo());
  const post = req.method === 'POST' && Object.hasOwn(posts, url) ? posts[url] : undefined;
  if (!post) return json(res, 404, { error: 'Not found.' });
  json(res, 200, post(await readBody(req)));
}

const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' };

function serveFile(res: ServerResponse, url: string): void {
  const file = path.join(dist, url === '/' ? 'index.html' : path.normalize(decodeURIComponent(url)));
  if (!inside(file, dist) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}

const server = createServer(async (req, res) => {
  if (!isAllowed(req)) {
    res.writeHead(403).end(`Open this page at ${origins.join(' or ')}`);
    return;
  }
  const url = (req.url ?? '/').split('?')[0]!;
  try {
    if (url.startsWith('/api/')) await api(req, res, url);
    else if (vite) vite.middlewares(req, res);
    else serveFile(res, url);
  } catch (e) {
    const bad = e instanceof BadRequest || e instanceof URIError;
    if (!bad) console.error(e);
    if (!res.headersSent) json(res, bad ? 400 : 500, { error: bad ? e.message : 'Something went wrong. See the terminal.' });
  }
});

const vite = dev ? await (await import('vite')).createServer({ root: project, server: { middlewareMode: true, hmr: { server } } }) : null;

server.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Try PORT=4601 npm start` : e);
  process.exit(1);
});

refresh();
setInterval(() => {
  try {
    refresh();
  } catch (e) {
    console.error(e);
  }
}, 1000);
setInterval(() => clients.forEach((res) => res.write(': ping\n\n')), 25_000);
server.listen(port, '127.0.0.1', () => console.log(`Artisans is open at http://localhost:${port}`));
