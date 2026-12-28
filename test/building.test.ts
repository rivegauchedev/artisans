import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildSnapshot, officeDir, resumeCommand } from '../server/building.ts';
import { expand, tilde } from '../server/paths.ts';
import type { RawSession } from '../server/reader.ts';
import { Store, type Saved } from '../server/store.ts';
import { CAST } from '../shared/types.ts';

const now = Date.now();
const session = (id: string, over: Partial<RawSession> = {}): RawSession => ({
  id, title: `Title ${id}`, cwd: '/dev/harbor', folder: '/c/one', pid: 1, tty: null, tmux: null, startedAt: 0,
  status: 'working', since: now, doing: '', hasCrew: false, finished: 0, crew: [], ...over,
});
const saved = (over: Partial<Saved> = {}): Saved => ({ settings: { folders: [], roots: ['/dev'], napMinutes: 30, hideDays: 3 }, names: {}, seats: {}, cast: {}, ...over });

test('a worktree joins the office of its workspace, and the closest root wins', () => {
  // Real paths use the separator of this computer, so the test does too.
  const office = (cwd: string, roots: string[]) => officeDir(path.normalize(cwd), roots.map(path.normalize));
  assert.equal(office('/dev/harbor/worktrees/x', ['/dev']), path.normalize('/dev/harbor'));
  assert.equal(office('/dev/me/tool/src', ['/dev', '/dev/me']), path.normalize('/dev/me/tool'));
  assert.equal(office('/dev', ['/dev']), path.normalize('/dev'));
  assert.equal(office('/developer/x', ['/dev']), path.normalize('/developer/x'));
});

test('a shortened home path expands back to the same folder', () => {
  const folder = path.join(homedir(), '.claude');
  assert.equal(expand(tilde(folder)), folder);
  assert.equal(expand('~/.claude'), folder);
  assert.equal(expand('~'), homedir());
});

test('two configs in one workspace share an office', () => {
  const { snapshot } = buildSnapshot([session('a'), session('b', { folder: '/c/two' })], saved(), now);
  assert.equal(snapshot.offices.length, 1);
  assert.deepEqual(snapshot.offices[0]?.configs, ['/c/one', '/c/two']);
});

test('pilots lead a table and lone runners share one', () => {
  const crew = [{ id: 'k', title: 'Tests', agentType: 'Explore', status: 'done' as const, since: 5, doing: 'x' }];
  const { snapshot } = buildSnapshot([session('lead', { hasCrew: true, finished: 4, crew }), session('b'), session('c')], saved(), now);
  const [first, lone] = snapshot.offices[0]!.tables;
  assert.deepEqual(first?.people.map((p) => [p.id, p.who === 'apprentice', p.lead, p.status]), [['lead', false, true, 'working'], ['lead/k', true, false, 'done']]);
  assert.equal(first?.finished, 4);
  assert.deepEqual(lone?.people.map((p) => p.id), ['b', 'c']);
});

test('renames and seat moves stick, and a missing table falls back', () => {
  const data = saved({ names: { lead: 'Checkout', '/dev/harbor': 'HQ' }, seats: { b: 'lead', c: 'gone' } });
  const office = buildSnapshot([session('lead', { hasCrew: true }), session('b'), session('c')], data, now).snapshot.offices[0]!;
  assert.equal(office.name, 'HQ');
  assert.equal(office.tables[0]?.name, 'Checkout');
  assert.deepEqual(office.tables.map((t) => t.people.map((p) => p.id)), [['lead', 'b'], ['c']]);
});

test('a session moved to a full table sits before the apprentices', () => {
  const crew = ['x', 'y'].map((id) => ({ id, title: id, agentType: 'Plan', status: 'working' as const, since: 5, doing: '' }));
  const { snapshot } = buildSnapshot([session('lead', { hasCrew: true, crew }), session('b'), session('c')], saved({ seats: { b: 'lead', c: 'lead' } }), now);
  assert.deepEqual(snapshot.offices[0]?.tables[0]?.people.map((p) => p.id), ['lead', 'b', 'c', 'lead/x', 'lead/y']);
});

test('characters are unique in an office until the cast runs out, and stay put', () => {
  const data = saved();
  const all = Array.from({ length: CAST.length + 1 }, (_, i) => session(`s${i}`));
  assert.equal(buildSnapshot(all.slice(0, -1), data, now).castChanged, true);
  assert.equal(new Set(Object.values(data.cast)).size, CAST.length);
  const before = { ...data.cast };
  assert.equal(buildSnapshot(all.slice(1, 3), data, now).castChanged, false);
  buildSnapshot(all, data, now);
  assert.deepEqual({ ...data.cast, s16: undefined }, { ...before, s16: undefined });
  assert.ok(data.cast.s16);
});

test('long sleepers are hidden and counted, blocked ones never are', () => {
  const old = now - 10 * 86_400_000;
  const list = [session('a', { status: 'sleeping', since: old }), session('b', { status: 'blocked', since: old })];
  const { snapshot } = buildSnapshot(list, saved(), now);
  assert.equal(snapshot.hidden, 1);
  assert.equal(snapshot.offices[0]?.tables[0]?.people[0]?.id, 'b');
});

test('the resume command keeps the config folder and quotes safely', () => {
  assert.equal(resumeCommand({ id: 'x', cwd: '/a', folder: path.join(homedir(), '.claude') }), 'cd /a && claude --resume x');
  assert.equal(resumeCommand({ id: 'x', cwd: "/it's $me", folder: '/c/w' }), "cd '/it'\\''s $me' && CLAUDE_CONFIG_DIR=/c/w claude --resume x");
});

test('the store saves, loads, and refuses a broken file instead of wiping it', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'artisans-'));
  const file = path.join(dir, 'deep', 'config.json');
  const store = new Store(file);
  store.data = saved({ names: { a: 'B' } });
  store.save();
  assert.deepEqual(new Store(file).data, store.data);
  writeFileSync(file, '{oops');
  assert.throws(() => new Store(file), /not valid/);
  rmSync(dir, { recursive: true });
});
