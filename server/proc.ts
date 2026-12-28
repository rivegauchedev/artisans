import { readFileSync } from 'node:fs';

export interface ProcInfo {
  alive: boolean;
  tty: string | null;
}

/** Check that a PID is running and is still the same process that wrote the session file. */
export function inspect(pid: number, procStart: string | undefined): ProcInfo {
  if (!Number.isInteger(pid) || pid <= 0) return { alive: false, tty: null };
  if (process.platform !== 'linux') {
    try {
      process.kill(pid, 0);
      return { alive: true, tty: null };
    } catch (e) {
      return { alive: (e as NodeJS.ErrnoException).code === 'EPERM', tty: null };
    }
  }
  try {
    return parseStat(readFileSync(`/proc/${pid}/stat`, 'utf8'), procStart);
  } catch {
    return { alive: false, tty: null };
  }
}

export function parseStat(stat: string, procStart: string | undefined): ProcInfo {
  // The command name sits in parentheses and may hold spaces, so split after the last one.
  const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
  const state = fields[0], ttyNr = Number(fields[4]), started = fields[19];
  if (state === 'Z' || state === 'X') return { alive: false, tty: null };
  if (procStart && /^\d+$/.test(procStart) && started !== procStart) return { alive: false, tty: null };
  const major = (ttyNr >> 8) & 0xfff, minor = (ttyNr & 0xff) | ((ttyNr >> 12) & 0xfff00);
  const tty = major >= 136 && major <= 143 ? `pts/${(major - 136) * 256 + minor}` : major === 4 ? `tty${minor}` : null;
  return { alive: true, tty };
}
