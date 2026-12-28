import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { CAST, type Settings, type Who } from '../shared/types.ts';

export interface Saved {
  /** Null until the first setup is finished. */
  settings: Settings | null;
  /** Names the user gave, by office or table id. */
  names: Record<string, string>;
  /** Tables the user moved a session to, by session id. */
  seats: Record<string, string>;
  /** Character of each session, by session id. */
  cast: Record<string, Who>;
}

export const defaultFile = path.join(process.env.XDG_CONFIG_HOME || path.join(homedir(), '.config'), 'artisans', 'config.json');

export class Store {
  data: Saved = { settings: null, names: {}, seats: {}, cast: {} };
  readonly file: string;

  constructor(file = defaultFile) {
    this.file = file;
    let text: string;
    try {
      text = readFileSync(file, 'utf8');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw e;
    }
    try {
      const raw = JSON.parse(text);
      this.data = {
        settings: raw.settings ? cleanSettings(raw.settings) : null,
        names: strings(raw.names),
        seats: strings(raw.seats),
        cast: Object.fromEntries(Object.entries(strings(raw.cast)).filter(([, w]) => (CAST as readonly string[]).includes(w))) as Record<string, Who>,
      };
    } catch (e) {
      throw new Error(`${file} is not valid. Fix or delete it, then start again. (${(e as Error).message})`);
    }
  }

  save(): void {
    mkdirSync(path.dirname(this.file), { recursive: true });
    const temp = `${this.file}.tmp`;
    writeFileSync(temp, JSON.stringify(this.data, null, 2) + '\n', { mode: 0o600 });
    renameSync(temp, this.file);
  }
}

export function cleanSettings(raw: any): Settings {
  const paths = (v: unknown) => [...new Set(Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string' && p.trim() !== '') : [])];
  const number = (v: unknown, fallback: number, min: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min ? v : fallback);
  return { folders: paths(raw?.folders), roots: paths(raw?.roots), napMinutes: number(raw?.napMinutes, 30, 1), hideDays: number(raw?.hideDays, 3, 0) };
}

function strings(v: unknown): Record<string, string> {
  return Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter((e): e is [string, string] => typeof e[1] === 'string'));
}
