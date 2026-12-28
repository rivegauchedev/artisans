<script lang="ts">
  import type { FolderInfo, Settings, SetupInfo, Snapshot } from '../shared/types.ts';
  import { post } from './lib/live.svelte.ts';
  import Person from './lib/Person.svelte';
  import { WALLS } from './lib/words.ts';

  let found = $state<FolderInfo[]>([]);
  let settings = $state<Settings | null>(null);
  let firstRun = $state(true);
  let preview = $state<Snapshot | null>(null);
  let folder = $state(''), root = $state('');
  let problem = $state('');
  let saving = $state(false);

  fetch('/api/setup').then((r) => r.json()).then((info: SetupInfo) => {
    ({ found, settings, firstRun } = info);
  }).catch(() => (problem = 'Could not load the settings. Reload the page to try again.'));

  $effect(() => {
    if (!settings) return;
    const wanted = $state.snapshot(settings);
    let current = true;
    post<Snapshot>('/api/preview', wanted).then((s) => current && (preview = s)).catch(() => {});
    return () => (current = false);
  });

  const naps = [10, 30, 60, 240], days = [1, 3, 7, 0];
  const withCurrent = (list: number[], v: number) => (list.includes(v) ? list : [v, ...list]);
  const nap = (m: number) => (m < 60 ? `${m} minutes` : m === 60 ? '1 hour' : `${m / 60} hours`);
  const day = (d: number) => (d === 0 ? 'Never' : d === 1 ? 'After 1 day asleep' : `After ${d} days asleep`);
  const sessions = (n: number) => (n === 1 ? '1 open session' : `${n} open sessions`);

  function toggle(path: string, on: boolean) {
    settings!.folders = on ? [...settings!.folders, path] : settings!.folders.filter((p) => p !== path);
  }
  async function check(path: string): Promise<FolderInfo | null> {
    problem = '';
    try {
      return await post<FolderInfo>('/api/folder', { path });
    } catch (e) {
      problem = (e as Error).message;
      return null;
    }
  }
  async function addFolder(e: SubmitEvent) {
    e.preventDefault();
    const info = folder.trim() ? await check(folder) : null;
    if (!info) return;
    if (!found.some((f) => f.path === info.path)) found.push(info);
    if (!settings!.folders.includes(info.path)) toggle(info.path, true);
    folder = '';
  }
  async function addRoot(e: SubmitEvent) {
    e.preventDefault();
    const info = root.trim() ? await check(root) : null;
    if (!info) return;
    if (!settings!.roots.includes(info.path)) settings!.roots.push(info.path);
    root = '';
  }
  async function save() {
    saving = true;
    problem = '';
    try {
      await post('/api/settings', settings);
      location.hash = '#/';
    } catch (e) {
      problem = (e as Error).message;
    }
    saving = false;
  }
</script>

<div class="page">
  {#if settings}
    <main>
      <h1>{firstRun ? 'Which Claude folders should I watch?' : 'Settings'}</h1>
      <p>Start with the default, or add more. Artisans only reads these folders, and never changes your sessions.</p>
      <div>
        {#each found as f, i (f.path)}
          <label class="pick" for="folder-{i}">
            <input id="folder-{i}" type="checkbox" checked={settings.folders.includes(f.path)} onchange={(e) => toggle(f.path, e.currentTarget.checked)}>
            <span><strong>{f.path}</strong><br><small>{f.isDefault ? 'Default. ' : ''}{sessions(f.sessions)}</small></span>
          </label>
        {/each}
      </div>
      <form onsubmit={addFolder}>
        <div><label for="folder">Add another Claude folder</label><input id="folder" type="text" bind:value={folder} placeholder="~/.claude-work"></div>
        <button class="ghost">Add folder</button>
      </form>

      <h2>Where do you keep your projects?</h2>
      <p>Each folder directly inside one of these becomes an office. Everything deeper, like worktrees, joins it.</p>
      <ul>
        {#each settings.roots as r (r)}
          <li><strong>{r}</strong><button class="ghost" aria-label="Remove {r}" onclick={() => (settings!.roots = settings!.roots.filter((x) => x !== r))}>Remove</button></li>
        {/each}
      </ul>
      <form onsubmit={addRoot}>
        <div><label for="root">Add a projects folder</label><input id="root" type="text" bind:value={root} placeholder="~/dev"></div>
        <button class="ghost">Add folder</button>
      </form>

      <div class="times">
        <div><label for="nap">A done agent falls asleep after</label>
          <select id="nap" bind:value={settings.napMinutes}>{#each withCurrent(naps, settings.napMinutes) as m}<option value={m}>{nap(m)}</option>{/each}</select></div>
        <div><label for="hide">Hide an agent</label>
          <select id="hide" bind:value={settings.hideDays}>{#each withCurrent(days, settings.hideDays) as d}<option value={d}>{day(d)}</option>{/each}</select></div>
      </div>
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      <div class="end">
        <button class="gold" disabled={saving || !settings.folders.length} onclick={save}>{firstRun ? 'Open the building' : 'Save'}</button>
        {#if !firstRun}<a href="#/">Cancel</a>{/if}
      </div>
    </main>
    <section>
      {#if preview}
        <h2>{#if preview.offices.length}This opens <span class="number">{preview.offices.length}</span> {preview.offices.length === 1 ? 'office' : 'offices'}{:else}Nobody is in yet{/if}</h2>
        {#if preview.hidden}<p class="asleep">{preview.hidden === 1 ? '1 agent has' : `${preview.hidden} agents have`} been asleep too long and will stay hidden.</p>{/if}
        <div class="roof"></div><div class="eave"></div>
        <div class="offices">
          {#each preview.offices as o, i (o.id)}
            <div class="office" style:background={WALLS[i % WALLS.length]!.wall}>
              <div><strong class="name">{o.name}</strong><br>{o.dir}<br>From {o.configs.join(' and ')}</div>
              <span><Person who={o.tables[0]!.people[0]!.who} status="working" /></span>
            </div>
          {/each}
        </div>
      {/if}
    </section>
  {:else if problem}<p class="problem" role="alert">{problem}</p>{/if}
</div>

<style>
  .page { min-height: 100dvh; background: var(--dusk) fixed; font-size: 17px; padding: clamp(24px, 4vw, 56px) clamp(16px, 5vw, 72px); display: flex; flex-wrap: wrap; gap: 44px 72px; align-items: flex-start }
  main { flex: 1 1 460px; display: grid; gap: 18px }
  h1 { font-size: 44px }
  h2 { font-size: 27px }
  main h2 { margin-top: 14px }
  p { max-width: 58ch }
  .pick { display: flex; gap: 14px; align-items: center; padding: 12px 0; border-top: 2px solid #ffffff2e; cursor: pointer; overflow-wrap: anywhere }
  .pick input { width: 24px; height: 24px; flex: none; accent-color: var(--gold) }
  small { font-size: 15px; color: #ddd3f2 }
  form { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end }
  form div { flex: 1 1 240px }
  form label, .times label { display: block; font-weight: 700; font-size: 15px; margin-bottom: 4px }
  input[type='text'], select { width: 100%; min-height: 48px; border: 0; padding: 0 12px; background: var(--cream); color: var(--ink) }
  .ghost { min-height: 48px; border: 2px solid var(--cream); background: none; color: var(--cream); padding: 0 18px; font-weight: 700 }
  ul { list-style: none; margin: 0; padding: 0 }
  li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 2px solid #ffffff2e; overflow-wrap: anywhere }
  .times { display: flex; flex-wrap: wrap; gap: 14px }
  .times div { flex: 1 1 220px }
  .problem { color: #ffb08a; font-weight: 700 }
  .end { display: flex; align-items: center; gap: 22px }
  section { flex: 1 1 400px }
  section h2 { margin-bottom: 10px }
  .number { font-family: Figtree, sans-serif }
  .asleep { margin-bottom: 14px }
  .roof { height: 20px; margin: 0 14px; background: #7c2f3c }
  .eave { height: 12px; background: #a8434a }
  .offices { background: #57293f; padding: 12px; display: grid; gap: 10px; min-height: 90px }
  .office { color: var(--ink); padding: 12px 16px 0; display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; font-size: 15px; overflow-wrap: anywhere }
  .office div { padding-bottom: 12px }
  .office > span { width: 74px; flex: none }
  .name { font: 700 24px 'Pixelify Sans', monospace }
</style>
