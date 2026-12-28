# Artisans

A pixel art office building that shows what your Claude Code agents are doing.

- Each project folder is an **office**.
- Each session that starts subagents leads a **table**, with its subagents around it as apprentices.
- Sessions without subagents share the **Lone runners** table.

## Run it

Needs Node 24 or newer.

```sh
npm install
npm start
```

Open http://localhost:4600. The first visit asks which Claude folders to read and where you keep your projects. To use another port, run `PORT=4601 npm start`.

## What the moods mean

| Mood | Meaning |
|---|---|
| Working | Claude is busy, or a background command is running |
| Blocked | Claude needs a permission or an answer from you |
| Done | Finished, waiting for your next request |
| Sleeping | Done, or stuck on a background command, for longer than your nap time |

A finished apprentice waves for a minute, then leaves. An unfinished one that is silent for 30 minutes is treated as gone.

When a subagent needs permission, its lead shows as blocked, because Claude Code records the wait on the session.

## Privacy

The server only listens on this computer and only reads your Claude folders. To open it from other devices, put a proxy such as Tailscale Serve in front and set `ARTISANS_ORIGIN` to the address you will open, for example `ARTISANS_ORIGIN=https://my-pc.example.ts.net:4600 npm start`. There is no login, so anyone who can reach that address can see your sessions and change settings. Your settings, names and seats are saved in `~/.config/artisans/config.json`.

It relies on files that Claude Code writes for its own use (`sessions/*.json` and `projects/**/subagents`). They are not a public format, so a Claude Code update may need a change in `server/reader.ts`.

## Work on it

```sh
npm run dev     # serves the source with live reload
npm test
npm run check
```

`server/` reads the sessions and serves the page, `shared/` holds the types, `src/` is the Svelte page.
