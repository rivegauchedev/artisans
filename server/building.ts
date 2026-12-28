import { homedir } from 'node:os';
import path from 'node:path';
import { CAST, type Office, type Person, type Snapshot, type Table, type Who } from '../shared/types.ts';
import { expand, inside, tilde } from './paths.ts';
import type { RawSession } from './reader.ts';
import type { Saved } from './store.ts';

const DAY = 86_400_000;

/** The folder a session belongs to: the child of the closest root, or its own folder outside any root. */
export function officeDir(cwd: string, roots: string[]): string {
  const root = roots.filter((r) => inside(cwd, r)).sort((a, b) => b.length - a.length)[0];
  if (!root || cwd === root) return cwd;
  return path.join(root, path.relative(root, cwd).split(path.sep)[0]!);
}

/** Group sessions into offices and tables. Fills in missing characters on `saved` and says if it did. */
export function buildSnapshot(sessions: RawSession[], saved: Saved, now = Date.now()): { snapshot: Snapshot; castChanged: boolean } {
  const settings = saved.settings;
  if (!settings) return { snapshot: { ready: false, offices: [], hidden: 0 }, castChanged: false };
  const roots = settings.roots.map(expand);
  const visible = sessions.filter((s) => !(settings.hideDays && s.status === 'sleeping' && now - s.since > settings.hideDays * DAY));

  const groups = new Map<string, RawSession[]>();
  for (const s of visible) {
    const dir = officeDir(s.cwd, roots);
    groups.set(dir, [...(groups.get(dir) ?? []), s]);
  }

  let castChanged = false;
  const offices: Office[] = [];
  for (const [dir, group] of groups) {
    const taken = new Set(group.map((s) => saved.cast[s.id]).filter(Boolean));
    for (const s of group) {
      if (saved.cast[s.id]) continue;
      const who = pick(s.id, taken);
      saved.cast[s.id] = who;
      taken.add(who);
      castChanged = true;
    }

    const crews = group.filter((s) => s.hasCrew);
    const tables: Table[] = crews.map((s) => ({
      id: s.id, kind: 'crew', name: saved.names[s.id] ?? s.title, finished: s.finished,
      people: [toPerson(s, saved.cast[s.id]!, true), ...s.crew.map((a): Person => ({ ...toPerson(s, 'apprentice', false), ...a, id: `${s.id}/${a.id}`, who: 'apprentice' }))],
    }));
    const loneId = `lone:${dir}`;
    const lone: Table = { id: loneId, kind: 'lone', name: saved.names[loneId] ?? 'Lone runners', finished: 0, people: [] };
    for (const s of group) {
      if (s.hasCrew) continue;
      const seat = tables.find((t) => t.id === saved.seats[s.id]) ?? lone;
      // Sessions sit before apprentices, so a full table never hides one.
      seat.people.splice(seat.people.filter((p) => !p.agentType).length, 0, toPerson(s, saved.cast[s.id]!, false));
    }
    if (lone.people.length) tables.push(lone);
    offices.push({ id: dir, name: saved.names[dir] ?? defaultName(dir), dir: tilde(dir), configs: [...new Set(group.map((s) => tilde(s.folder)))].sort(), tables });
  }
  offices.sort((a, b) => a.id.localeCompare(b.id));
  return { snapshot: { ready: true, offices, hidden: sessions.length - visible.length }, castChanged };
}

function defaultName(dir: string): string {
  if (dir === homedir()) return 'Home';
  const base = path.basename(dir) || dir;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function pick(id: string, taken: Set<Who | undefined>): Who {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  for (let i = 0; i < CAST.length; i++) {
    const who = CAST[(hash + i) % CAST.length]!;
    if (!taken.has(who)) return who;
  }
  return CAST[hash % CAST.length]!;
}

function toPerson(s: RawSession, who: Who, lead: boolean): Person {
  return {
    id: s.id, who, title: s.title, agentType: null, status: s.status, since: s.since, doing: s.doing, lead,
    proc: { pid: s.pid, tty: s.tty, tmux: s.tmux, cwd: tilde(s.cwd), config: tilde(s.folder), sessionId: s.id, resume: resumeCommand(s) },
  };
}

export function resumeCommand(s: Pick<RawSession, 'cwd' | 'folder' | 'id'>): string {
  const env = s.folder === path.join(homedir(), '.claude') ? '' : `CLAUDE_CONFIG_DIR=${quote(s.folder)} `;
  return `cd ${quote(s.cwd)} && ${env}claude --resume ${quote(s.id)}`;
}

function quote(v: string): string {
  return /^[\w./-]+$/.test(v) ? v : `'${v.replaceAll("'", `'\\''`)}'`;
}
