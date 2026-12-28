# Artisans

A pixel art office building that shows what your Claude Code agents are doing.

![Eight historical characters and an apprentice sitting in a row](docs/images/cast.svg)

> [!WARNING]
> **This project was generated with AI and may not be maintained.** The code, the design and these docs were made with Claude. Issues and pull requests may go unanswered, and a Claude Code update can break it at any time. Read the code before you rely on it.

![The building, with four offices and a list of agents that need you](docs/images/building.png)

The screenshots are mockups from the original design and use made-up projects. The app may look a little different.

## How it works

- Each project folder is an **office**.
- Each session that has started subagents leads a **table**, with its subagents around it as apprentices.
- Sessions without subagents share the **Lone runners** table.
- The **Needs you** list shows blocked sessions first, then finished ones.

Each session gets a historical character and keeps it. Two sessions in one office get different characters until all 16 are taken.

## Run it

Needs [Node](https://nodejs.org) 24 or newer, and Claude Code on the same computer.

```sh
git clone https://github.com/rivegauchedev/artisans.git
cd artisans
npm install
npm start
```

Open http://localhost:4600. The first visit asks which Claude folders to read and where you keep your projects.

![The setup page, with Claude folders on the left and the offices they open on the right](docs/images/setup.png)

## Moods

| | Mood | Meaning |
|---|---|---|
| <img src="docs/images/working.svg" width="64" alt=""> | Working | Claude is busy, or a background command is running |
| <img src="docs/images/blocked.svg" width="64" alt=""> | Blocked | Claude needs a permission or an answer from you |
| <img src="docs/images/done.svg" width="64" alt=""> | Done | Finished, waiting for your next request |
| <img src="docs/images/sleeping.svg" width="64" alt=""> | Sleeping | Done, or stuck on a background command, for longer than your nap time |

A finished apprentice waves for a minute, then leaves. An unfinished one that is silent for 30 minutes is treated as gone.

When a subagent needs permission, its lead shows as blocked, because Claude Code records the wait on the session.

## Inside an office

![The Harbor office, with four tables and the details of one apprentice](docs/images/office.png)

Point at someone to see what they are doing, or click to keep them selected. From here you can:

- See the process ID, terminal, folder and session ID.
- Copy the command that resumes the session.
- Rename the office and its tables. Clear a name to go back to the default.
- Move a session without subagents to another table.

## Settings

| Setting | Default | What it does |
|---|---|---|
| Claude folders | `~/.claude` | Where to read sessions. Other `~/.claude-*` folders are offered if they hold sessions. |
| Projects folders | The first common one found, such as `~/dev` | Each folder directly inside becomes an office. Anything deeper, like a worktree, joins it. |
| Nap time | 30 minutes | How long a done agent waits before it falls asleep. |
| Hide an agent | After 3 days asleep | Leaves old sessions out of the building. |

These environment variables are read at start:

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `4600` | Port to listen on |
| `ARTISANS_ORIGIN` | Not set | One extra address allowed to open the page. See below. |
| `ARTISANS_CONFIG` | `~/.config/artisans/config.json` | Where settings, names, seats and characters are saved |

## Open it from other devices

The server only listens on this computer. To reach it from elsewhere, put a proxy in front and set `ARTISANS_ORIGIN` to the address you will open. With [Tailscale Serve](https://tailscale.com/kb/1312/serve):

```sh
tailscale serve --bg --https=4600 http://127.0.0.1:4600
ARTISANS_ORIGIN=https://my-pc.example.ts.net:4600 npm start
```

Give it its own port or hostname, because it does not work under a path such as `/artisans`.

**There is no login.** Anyone who can reach that address can see your sessions and change settings. Do not put it on the public internet.

## Privacy

Artisans has no analytics and sends your session data only to the browsers that open the page. It reads your Claude folders and never writes to them.

## Limits

- It relies on files that Claude Code writes for its own use (`sessions/*.json` and `projects/**/subagents`). They are not a public format, so an update may need a change in `server/reader.ts`.
- Terminal names, and the check that a process ID was not reused, only work on Linux.

## Work on it

```sh
npm run dev     # serves the source with live reload
npm test
npm run check   # types
```

| Folder | What is in it |
|---|---|
| `server/` | Reads the sessions every second, groups them into offices, and serves the page |
| `shared/` | Types used by both sides |
| `src/` | The Svelte page. Characters are drawn in `src/lib/sprite.ts` |
| `test/` | Tests for the reader and the building |
| `docs/images/` | Images for this page, taken from the design |

The server sends each change to the page as a server-sent event.
