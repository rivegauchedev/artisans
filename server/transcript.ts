import { closeSync, openSync, readSync, statSync } from 'node:fs';
import path from 'node:path';

export interface Activity {
  /** What the latest tool call is doing, in plain words. */
  tool: string | null;
  /** First line of the latest reply. */
  text: string | null;
}

const NONE: Activity = { tool: null, text: null };
const cache = new Map<string, { key: string; value: Activity }>();

/** Read the end of a transcript and work out the latest activity. Cached until the file changes. */
export function readActivity(file: string): Activity {
  let size: number, mtime: number;
  try {
    ({ size, mtimeMs: mtime } = statSync(file));
  } catch {
    return NONE;
  }
  const key = `${size}:${mtime}`;
  const hit = cache.get(file);
  if (hit?.key === key) return hit.value;
  let value = parseActivity(readTail(file, size, 128 * 1024));
  // One huge tool result can fill the tail, so look further back once.
  if (!value.tool && !value.text && size > 128 * 1024) value = parseActivity(readTail(file, size, 2 * 1024 * 1024));
  cache.set(file, { key, value });
  return value;
}

export function forgetActivity(keep: Set<string>): void {
  for (const file of cache.keys()) if (!keep.has(file)) cache.delete(file);
}

function readTail(file: string, size: number, max: number): string {
  const length = Math.min(size, max);
  const buffer = Buffer.alloc(length);
  let fd: number;
  try {
    fd = openSync(file, 'r');
  } catch {
    return '';
  }
  try {
    const read = readSync(fd, buffer, 0, length, size - length);
    return buffer.toString('utf8', 0, read);
  } finally {
    closeSync(fd);
  }
}

export function parseActivity(tail: string): Activity {
  const lines = tail.split('\n');
  let tool: string | null = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!;
    if (!line.includes('"assistant"')) continue;
    let entry: any;
    try {
      entry = JSON.parse(line);
    } catch {
      continue; // first line of the tail is usually cut, last may be half written
    }
    if (entry?.type !== 'assistant' || !Array.isArray(entry.message?.content)) continue;
    for (const part of entry.message.content.toReversed()) {
      if (part?.type === 'text' && firstLine(part.text)) return { tool, text: firstLine(part.text) };
      if (part?.type === 'tool_use' && !tool) tool = describeTool(part.name, part.input);
    }
  }
  return { tool, text: null };
}

function firstLine(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/^[\s#>*-]+/, '').replace(/[*_`]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
    if (line) return clip(line);
  }
  return null;
}

export function clip(text: string, max = 140): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? flat.slice(0, max - 3).trimEnd() + '...' : flat;
}

export function describeTool(name: unknown, input: any): string {
  const n = typeof name === 'string' ? name : 'a tool';
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
  const file = str(input?.file_path) ?? str(input?.notebook_path);
  const base = file ? path.basename(file) : null;
  if (n === 'Read' && base) return `Reading ${base}`;
  if ((n === 'Edit' || n === 'NotebookEdit') && base) return `Editing ${base}`;
  if (n === 'Write' && base) return `Writing ${base}`;
  if (n === 'AskUserQuestion') return 'Asking you a question';
  if (n === 'ExitPlanMode') return 'Showing you a plan';
  if (n === 'Agent' || n === 'Task') return clip(`Briefing an apprentice: ${str(input?.description) ?? 'new task'}`);
  if (n === 'WebSearch' && str(input?.query)) return clip(`Searching the web: ${input.query}`);
  if ((n === 'Grep' || n === 'Glob') && str(input?.pattern)) return clip(`Searching for ${input.pattern}`);
  if (str(input?.description)) return clip(input.description);
  if (n === 'Bash' && str(input?.command)) return clip(`Running ${input.command}`);
  return `Using ${n.replace(/^mcp__/, '').replace(/__/g, ' ').replace(/_/g, ' ')}`;
}
