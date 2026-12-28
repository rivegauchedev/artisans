export type Status = 'working' | 'blocked' | 'done' | 'sleeping';

export const CAST = [
  'ada', 'leonardo', 'hypatia', 'gutenberg', 'hokusai', 'curie', 'jazari', 'sorjuana',
  'mozart', 'shakespeare', 'nefertiti', 'tesla', 'mansamusa', 'zhangheng', 'newton', 'joan',
] as const;
export type Who = (typeof CAST)[number] | 'apprentice';

export interface Proc {
  pid: number;
  tty: string | null;
  tmux: string | null;
  cwd: string;
  config: string;
  sessionId: string;
  resume: string;
}

export interface Person {
  id: string;
  who: Who;
  /** Session title, or the task given to a subagent. */
  title: string;
  /** Subagent type such as Explore. Null for a session. */
  agentType: string | null;
  status: Status;
  /** Epoch ms when the current status began. */
  since: number;
  doing: string;
  /** True when this session leads its own table. */
  lead: boolean;
  proc: Proc;
}

export interface Table {
  id: string;
  name: string;
  kind: 'crew' | 'lone';
  /** Subagents that already finished and left. */
  finished: number;
  people: Person[];
}

export interface Office {
  id: string;
  name: string;
  dir: string;
  configs: string[];
  tables: Table[];
}

export interface Snapshot {
  ready: boolean;
  offices: Office[];
  /** Sessions left out because they slept longer than the limit. */
  hidden: number;
}

export interface Settings {
  /** Claude config folders to read. */
  folders: string[];
  /** Folders whose direct children each become an office. */
  roots: string[];
  napMinutes: number;
  /** Hide sessions asleep this many days. 0 shows everything. */
  hideDays: number;
}

export interface FolderInfo {
  path: string;
  sessions: number;
  isDefault: boolean;
}

export interface SetupInfo {
  firstRun: boolean;
  settings: Settings;
  found: FolderInfo[];
}
