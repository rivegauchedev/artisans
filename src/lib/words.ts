import type { Office, Person, Status, Table, Who } from '../../shared/types.ts';

export const ORDER: Status[] = ['working', 'blocked', 'done', 'sleeping'];
export const LABEL: Record<Status, string> = { working: 'Working', blocked: 'Blocked', done: 'Done', sleeping: 'Sleeping' };
export const COLOR: Record<Status, string> = { working: '#8fe3ff', blocked: '#ff9a6b', done: '#ffd84d', sleeping: '#c9c4ee' };

export const NAMES: Record<Who, string> = {
  ada: 'Ada Lovelace', leonardo: 'Leonardo da Vinci', hypatia: 'Hypatia', gutenberg: 'Johannes Gutenberg', hokusai: 'Hokusai', curie: 'Marie Curie', jazari: 'Ismail al-Jazari', sorjuana: 'Sor Juana',
  mozart: 'Wolfgang Mozart', shakespeare: 'William Shakespeare', nefertiti: 'Nefertiti', tesla: 'Nikola Tesla', mansamusa: 'Mansa Musa', zhangheng: 'Zhang Heng', newton: 'Isaac Newton', joan: 'Joan of Arc',
  apprentice: 'Apprentice',
};

export const WALLS = [
  { wall: '#f0b98d', floor: '#a3563f' }, { wall: '#8fc7c0', floor: '#3f7f7c' }, { wall: '#e9cf7a', floor: '#a9832f' },
  { wall: '#b9a7dd', floor: '#6a5796' }, { wall: '#e8a5a5', floor: '#9b4a55' }, { wall: '#a9c2e6', floor: '#48699b' },
];

export function counts(people: Person[]): Record<Status, number> {
  const c = { working: 0, blocked: 0, done: 0, sleeping: 0 };
  for (const p of people) c[p.status]++;
  return c;
}

export const everyone = (offices: Office[]): Person[] => offices.flatMap((o) => o.tables.flatMap((t) => t.people));

export function summary(people: Person[]): string {
  const c = counts(people);
  return (['blocked', 'done', 'working', 'sleeping'] as const).filter((k) => c[k]).map((k) => `${c[k]} ${k}`).join(', ');
}

export function ago(since: number, now: number): string {
  const min = Math.floor((now - since) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `for ${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `for ${h} h` : `for ${Math.floor(h / 24)} d`;
}

export function terminal(p: Person): string {
  return p.proc.tty ?? 'none';
}

export const SEATS = 7;
export interface SeatedTable extends Table { key: string }

/** A big lone runners group is split over several tables, so nobody is left out of sight. */
export function seated(tables: Table[]): SeatedTable[] {
  return tables.flatMap((t) => {
    if (t.kind === 'crew' || t.people.length <= SEATS) return [{ ...t, key: t.id }];
    return Array.from({ length: Math.ceil(t.people.length / SEATS) }, (_, i) => ({ ...t, key: `${t.id}#${i}`, people: t.people.slice(i * SEATS, (i + 1) * SEATS) }));
  });
}

/** Columns that make n boxes of the given shape as large as possible in a space. */
export function fit(n: number, width: number, height: number, ratio: number, gap: number, extra = 0): { cols: number; size: number } {
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= Math.max(n, 1); cols++) {
    const rows = Math.ceil(n / cols);
    const size = Math.min((width - gap * (cols - 1)) / cols, ((height - gap * (rows - 1)) / rows - extra) * ratio);
    if (size > best.size) best = { cols, size };
  }
  return best;
}
