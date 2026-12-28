import { homedir } from 'node:os';
import path from 'node:path';

export function expand(p: string): string {
  const t = p.trim();
  const full = t === '~' ? homedir() : t.startsWith('~/') || t.startsWith('~' + path.sep) ? path.join(homedir(), t.slice(2)) : t;
  return path.resolve(homedir(), full);
}

export function tilde(p: string): string {
  const home = homedir();
  return p === home ? '~' : p.startsWith(home + path.sep) ? '~' + p.slice(home.length) : p;
}

export function inside(child: string, parent: string): boolean {
  return child === parent || child.startsWith(parent.endsWith(path.sep) ? parent : parent + path.sep);
}
