import { readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import type { Status } from '../shared/types.ts';
import { inspect, type ProcInfo } from './proc.ts';
import { clip, forgetActivity, readActivity } from './transcript.ts';

export interface RawSubagent {
  id: string;
  title: string;
  agentType: string;
  status: Status;
  since: number;
  doing: string;
}

export interface RawSession {
  id: string;
  title: string;
  cwd: string;
  folder: string;
  pid: number;
  tty: string | null;
  tmux: string | null;
  startedAt: number;
  status: Status;
  since: number;
  doing: string;
  /** True once the session has started any subagent. */
  hasCrew: boolean;
  finished: number;
  crew: RawSubagent[];
}

export interface ReadOptions {
  napMinutes: number;
  now?: number;
  inspect?: (pid: number, procStart: string | undefined) => ProcInfo;
}

/** A finished apprentice waves for a minute before leaving. */
const WAVE_MS = 60_000;
/** An apprentice that never got marked finished is dropped after this much silence. */
const LOST_MS = 30 * 60_000;

/** Read every live session in the given Claude config folders. Never writes to them. */
export function readSessions(folders: string[], options: ReadOptions): RawSession[] {
  const now = options.now ?? Date.now();
  const check = options.inspect ?? inspect;
  const seenFiles = new Set<string>();
  const byId = new Map<string, RawSession>();
  for (const folder of folders) {
    for (const name of list(path.join(folder, 'sessions'))) {
      if (!/^\d+\.json$/.test(name)) continue;
      const s = readJson(path.join(folder, 'sessions', name));
      if (!s || typeof s.sessionId !== 'string' || typeof s.cwd !== 'string' || typeof s.pid !== 'number') continue;
      const proc = check(s.pid, s.procStart);
      if (!proc.alive) continue;
      const session = toSession(folder, s, proc, now, options.napMinutes * 60_000, seenFiles);
      const other = byId.get(session.id);
      if (!other || other.startedAt < session.startedAt) byId.set(session.id, session);
    }
  }
  forgetActivity(seenFiles);
  return [...byId.values()].sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));
}

function toSession(folder: string, s: any, proc: ProcInfo, now: number, napMs: number, seenFiles: Set<string>): RawSession {
  const since = num(s.statusUpdatedAt) ?? num(s.updatedAt) ?? num(s.startedAt) ?? now;
  const startedAt = num(s.startedAt) ?? since;
  const base = findBase(folder, s.cwd, s.sessionId);
  const transcript = `${base}.jsonl`;
  seenFiles.add(transcript);
  const activity = readActivity(transcript);
  const status = toStatus(s.status, now - since, napMs);
  let doing: string;
  if (status === 'blocked') {
    const why = typeof s.waitingFor === 'string' ? s.waitingFor : 'your answer';
    doing = why === 'permission prompt' ? `Needs your permission${activity.tool ? `: ${activity.tool}` : ''}` : `Waiting for ${why}`;
  } else if (status === 'working') {
    doing = s.status === 'shell' ? 'Waiting on a background command' : activity.tool ?? activity.text ?? 'Getting started';
  } else {
    doing = activity.text ?? 'Ready for your next request';
  }
  const crew = readCrew(path.join(base, 'subagents'), startedAt, now, seenFiles);
  return {
    id: s.sessionId, cwd: s.cwd, folder, pid: s.pid, tty: proc.tty, startedAt, status, since,
    title: typeof s.name === 'string' && s.name ? clip(s.name, 80) : path.basename(s.cwd),
    tmux: typeof s.tmux === 'string' ? s.tmux : null,
    doing: clip(doing), ...crew,
  };
}

export function toStatus(raw: unknown, age: number, napMs: number): Status {
  if (raw === 'waiting') return 'blocked';
  if (raw === 'busy') return 'working';
  if (age >= napMs) return 'sleeping'; // includes a forgotten dev server left running in a shell
  return raw === 'shell' ? 'working' : 'done';
}

function readCrew(dir: string, startedAt: number, now: number, seenFiles: Set<string>): Pick<RawSession, 'hasCrew' | 'finished' | 'crew'> {
  const metas = list(dir, true).filter((f) => f.endsWith('.meta.json')).sort();
  const crew: RawSubagent[] = [];
  let finished = 0;
  for (const name of metas) {
    const file = path.join(dir, name);
    const meta = readMeta(file);
    if (!meta) continue;
    const transcript = file.replace(/\.meta\.json$/, '.jsonl');
    const stat = statOf(transcript) ?? statOf(file);
    if (!stat) continue;
    const quiet = now - stat.mtimeMs;
    const lost = meta.finished !== true && (quiet > LOST_MS || stat.mtimeMs < startedAt);
    if (lost || (meta.finished === true && quiet > WAVE_MS)) {
      if (meta.finished === true) finished++;
      continue;
    }
    seenFiles.add(transcript);
    const activity = readActivity(transcript);
    const done = meta.finished === true;
    crew.push({
      id: path.basename(name, '.meta.json'),
      title: clip(typeof meta.description === 'string' && meta.description ? meta.description : 'Subagent', 80),
      agentType: typeof meta.agentType === 'string' ? meta.agentType : 'subagent',
      status: done ? 'done' : 'working',
      since: Math.round(done ? stat.mtimeMs : stat.birthtimeMs || stat.mtimeMs),
      doing: (done ? activity.text : activity.tool ?? activity.text) ?? (done ? 'Finished' : 'Getting started'),
    });
  }
  crew.sort((a, b) => a.since - b.since || a.id.localeCompare(b.id));
  return { hasCrew: metas.length > 0, finished, crew };
}

const bases = new Map<string, string>();
/** Transcript path without its extension. A session that changed folder keeps its first project folder. */
function findBase(folder: string, cwd: string, id: string): string {
  const key = `${folder}\0${id}`;
  const known = bases.get(key);
  if (known) return known;
  const projects = path.join(folder, 'projects');
  const usual = path.join(projects, projectSlug(cwd), id);
  const base = [usual, ...list(projects).map((p) => path.join(projects, p, id))].find((b) => statOf(`${b}.jsonl`));
  if (base) bases.set(key, base);
  return base ?? usual;
}

/** Claude Code names a project folder after its path, with other characters turned into dashes. */
export function projectSlug(cwd: string): string {
  return cwd.replace(/[^a-zA-Z0-9]/g, '-');
}

/** Config folders on this computer: the default first, then any ~/.claude-* that holds sessions or projects. */
export function findFolders(home = homedir()): string[] {
  const extra = list(home)
    .filter((n) => n.startsWith('.claude-'))
    .map((n) => path.join(home, n))
    .filter((p) => statOf(path.join(p, 'projects')) || statOf(path.join(p, 'sessions')));
  return [path.join(home, '.claude'), ...extra.sort()];
}

const metaCache = new Map<string, any>();
function readMeta(file: string): any {
  const hit = metaCache.get(file);
  if (hit) return hit;
  const meta = readJson(file);
  if (meta?.finished === true) metaCache.set(file, meta);
  return meta;
}

function list(dir: string, recursive = false): string[] {
  try {
    return readdirSync(dir, { recursive, encoding: 'utf8' });
  } catch {
    return [];
  }
}

function readJson(file: string): any {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null; // missing or half written, the next read will get it
  }
}

function statOf(file: string) {
  try {
    return statSync(file);
  } catch {
    return null;
  }
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
