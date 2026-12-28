import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { parseStat } from '../server/proc.ts';
import { findFolders, projectSlug, readSessions, toStatus } from '../server/reader.ts';
import { describeTool, parseActivity } from '../server/transcript.ts';

const root = mkdtempSync(path.join(tmpdir(), 'artisans-'));
after(() => rmSync(root, { recursive: true, force: true }));
const now = Date.now();
const MIN = 60_000;
let n = 0;

function put(file: string, value: unknown, age = 0): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
  const at = (now - age) / 1000;
  utimesSync(file, at, at);
}
const say = (...content: unknown[]) => JSON.stringify({ type: 'assistant', message: { content } }) + '\n';

function setup(session: object, transcript = '', project = '/w/app') {
  const folder = path.join(root, `c${++n}`);
  put(path.join(folder, 'sessions', '10.json'), { pid: 10, sessionId: 's1', cwd: '/w/app', startedAt: now - 90 * MIN, statusUpdatedAt: now - MIN, status: 'busy', name: 'Checkout', ...session });
  const base = path.join(folder, 'projects', projectSlug(project), 's1');
  put(`${base}.jsonl`, transcript);
  const read = (alive = true) => readSessions([folder], { napMinutes: 30, now, inspect: () => ({ alive, tty: 'pts/1' }) });
  return { folder, base, read };
}

test('a permission prompt shows as blocked with what it wants to do', () => {
  const { read } = setup({ status: 'waiting', waitingFor: 'permission prompt' }, say({ type: 'text', text: 'On it' }, { type: 'tool_use', name: 'Bash', input: { command: 'x', description: 'Run the migration' } }));
  const [s] = read();
  assert.equal(s?.status, 'blocked');
  assert.equal(s?.doing, 'Needs your permission: Run the migration');
});

test('status follows the raw value and the nap time', () => {
  const nap = 30 * MIN;
  assert.equal(toStatus('busy', 99 * nap, nap), 'working');
  assert.equal(toStatus('waiting', 99 * nap, nap), 'blocked');
  assert.equal(toStatus('idle', nap - 1, nap), 'done');
  assert.equal(toStatus('idle', nap, nap), 'sleeping');
  assert.equal(toStatus('shell', 0, nap), 'working');
  assert.equal(toStatus('shell', nap, nap), 'sleeping');
});

test('dead sessions and broken files are skipped', () => {
  const { folder, read } = setup({});
  put(path.join(folder, 'sessions', '11.json'), '{"pid": 11, "sess');
  assert.equal(read(false).length, 0);
  assert.equal(read(true).length, 1);
});

test('a reused PID is not the same process', () => {
  const stat = `42 (my (odd) app) S 1 42 42 34824 ${Array(14).fill(0).join(' ')} 777 0`;
  assert.deepEqual(parseStat(stat, '777'), { alive: true, tty: 'pts/8' });
  assert.equal(parseStat(stat, '778').alive, false);
  assert.equal(parseStat(stat, undefined).alive, true);
});

test('apprentices work, wave when finished, then leave', () => {
  const { base, read } = setup({});
  const add = (id: string, finished: boolean, age: number) => {
    put(path.join(base, 'subagents', `agent-${id}.meta.json`), { agentType: 'Explore', description: `Task ${id}`, ...(finished && { finished }) }, age);
    put(path.join(base, 'subagents', `agent-${id}.jsonl`), say({ type: 'text', text: 'Looking' }), age);
  };
  add('busy', false, 5 * MIN);
  add('waving', true, 10_000);
  add('gone', true, 5 * MIN);
  add('lost', false, 45 * MIN);
  add('crashed-before-restart', false, 100 * MIN);
  const [s] = read();
  assert.deepEqual(s?.crew.map((c) => [c.title, c.status]).sort(), [['Task busy', 'working'], ['Task waving', 'done']]);
  assert.equal(s?.finished, 1);
  assert.equal(s?.hasCrew, true);
});

test('finds the transcript of a session that changed folder', () => {
  const { read } = setup({ status: 'idle' }, say({ type: 'text', text: '## All **done**\nmore' }), '/w/elsewhere');
  assert.equal(read()[0]?.doing, 'All done');
});

test('activity survives cut lines and huge results', () => {
  const tail = 'ut off"}\n' + say({ type: 'text', text: 'Plan' }) + say({ type: 'tool_use', name: 'Edit', input: { file_path: '/a/cart.ts' } }) + '{"type":"assistant","mess';
  assert.deepEqual(parseActivity(tail), { tool: 'Editing cart.ts', text: 'Plan' });
  const { read } = setup({}, say({ type: 'text', text: 'Still here' }) + JSON.stringify({ type: 'user', big: 'x'.repeat(300_000) }) + '\n');
  assert.equal(read()[0]?.doing, 'Still here');
});

test('tools read as plain words', () => {
  assert.equal(describeTool('mcp__github__list_issues', {}), 'Using github list issues');
  assert.equal(describeTool('Agent', { description: 'Write tests' }), 'Briefing an apprentice: Write tests');
  assert.equal(describeTool(undefined, null), 'Using a tool');
});

test('finds extra config folders', () => {
  const home = path.join(root, 'home');
  put(path.join(home, '.claude', 'sessions', 'x'), '');
  put(path.join(home, '.claude-work', 'projects', 'x'), '');
  put(path.join(home, '.claude-empty', 'x'), '');
  assert.deepEqual(findFolders(home).map((p) => path.basename(p)), ['.claude', '.claude-work']);
});
