<script lang="ts">
  import type { Person as Someone, Snapshot, Table as TableData } from '../shared/types.ts';
  import FullScreen from './lib/FullScreen.svelte';
  import { live, post } from './lib/live.svelte.ts';
  import Person from './lib/Person.svelte';
  import { robeColor } from './lib/sprite.ts';
  import Table from './lib/Table.svelte';
  import { ago, COLOR, fit, LABEL, NAMES, seated, summary, terminal, WALLS } from './lib/words.ts';

  let { id, person, snapshot }: { id: string; person?: string; snapshot: Snapshot } = $props();
  const index = $derived(snapshot.offices.findIndex((o) => o.id === id));
  const office = $derived(snapshot.offices[index]);
  const colors = $derived(WALLS[Math.max(index, 0) % WALLS.length]!);
  const tables = $derived(seated(office?.tables ?? []));
  const people = $derived((office?.tables ?? []).flatMap((table) => table.people.map((p) => ({ table, p }))));

  // Hover previews someone, a click keeps them, so the mouse can travel to the panel.
  let hovered = $state<string | null>(null);
  let picked = $derived<string | null>(person ?? null);
  const shown = $derived(
    people.find((x) => x.p.id === hovered) ?? people.find((x) => x.p.id === picked) ?? people.find((x) => x.p.status === 'blocked') ?? people[0],
  );

  let width = $state(900), height = $state(700);
  const NOTE = 34;
  const plan = $derived(fit(tables.length, width - 60, height - 70, 100 / 76, 34, NOTE));
  const size = $derived(Math.max(260, Math.floor(Math.min(plan.size, 620))));

  let copied = $state<string | null>(null);
  let problem = $state('');

  function run(url: string, body: unknown) {
    problem = '';
    post(url, body).catch((e: Error) => (problem = e.message));
  }
  async function copy(p: Someone) {
    try {
      await navigator.clipboard.writeText(p.proc.resume);
      copied = p.id;
    } catch {
      problem = 'Could not copy. The command is shown under Session.';
    }
  }
  function note(t: TableData): string {
    if (t.kind === 'lone') return 'Sessions with no crew';
    const here = t.people.filter((p) => p.agentType).length;
    const crew = here ? `${here} ${here === 1 ? 'apprentice' : 'apprentices'} here` : 'No apprentices here';
    return `Led by ${NAMES[t.people[0]!.who]}. ${crew}${t.finished ? `, ${t.finished} finished and left` : ''}.`;
  }
  const nameOf = (table: TableData, p: Someone) => (p.agentType ? `${NAMES[table.people[0]!.who].split(' ')[0]}'s apprentice` : NAMES[p.who]);
  const roleOf = (table: TableData, p: Someone) => (p.agentType ? `${p.agentType} subagent` : p.lead ? `Leads ${table.name}` : p.title);
</script>

{#if !office}
  <div class="gone"><h1>Everyone has left this office</h1><p>It comes back when a Claude session opens in that folder.</p><a href="#/">Back to building</a></div>
{:else}
  <div class="page" style:background={colors.wall}>
    <header>
      <a class="back" href="#/">Back to building</a>
      <input class="title" aria-label="Office name" value={office.name} maxlength="80" size={Math.max(office.name.length, 4)}
        onchange={(e) => { const el = e.currentTarget; run('/api/rename', { id: office.id, name: el.value }); if (!el.value.trim()) el.value = office.name; }}
        onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}>
      <p>{office.dir}<br>Reads from {office.configs.join(' and ')}</p>
      <strong>{summary(people.map((x) => x.p))}</strong>
      <FullScreen />
    </header>
    <div class="main">
      <main style:--tile={colors.floor} bind:clientWidth={width} bind:clientHeight={height}>
        <div class="tables" style:grid-template-columns="repeat({plan.cols}, minmax(0, {size}px))">
          {#each tables as table (table.key)}
            <section>
              <Table {table} tags picked={picked} rename={(name) => run('/api/rename', { id: table.id, name })} onhover={(p) => (hovered = p?.id ?? null)} onpick={(p) => (picked = p.id)} />
              <p>{note(table)}</p>
            </section>
          {/each}
        </div>
      </main>
      {#if shown}
        {const { p, table } = $derived(shown)}
        <aside>
          <div class="who">
            <span class="face"><Person who={p.who} status={p.status} cap={robeColor(table.people[0]!.who)} /></span>
            <div><h2>{nameOf(table, p)}</h2><div class="role">{roleOf(table, p)}</div><strong style:color={COLOR[p.status]}>{LABEL[p.status]} {ago(p.since, live.now)}</strong></div>
          </div>
          {#if p.agentType}<p><strong>Task:</strong> {p.title}</p>{/if}
          <p class="doing">{p.doing}</p>
          <h3>Process</h3>
          <dl>
            <dt>PID</dt><dd>{p.proc.pid}{p.agentType ? ' (runs inside its lead)' : ''}</dd>
            <dt>Terminal</dt><dd>{terminal(p)}</dd>
            {#if p.proc.tmux}<dt>tmux</dt><dd>{p.proc.tmux}</dd>{/if}
            <dt>Folder</dt><dd>{p.proc.cwd}</dd>
            <dt>Config</dt><dd>{p.proc.config}</dd>
            <dt>Session</dt><dd>{p.proc.sessionId}</dd>
          </dl>
          <button class="gold" onclick={() => copy(p)}>{copied === p.id ? 'Copied' : 'Copy resume command'}</button>
          {#if p.agentType}
            <p class="hint">Apprentices share their lead's process and always sit at its table.</p>
          {:else if p.lead}
            <p class="hint">This session leads the table, so its crew stays with it.</p>
          {:else}
            <label for="seat">Seat at</label>
            <select id="seat" value={table.id} onchange={(e) => { picked = p.id; run('/api/seat', { sessionId: p.id, tableId: e.currentTarget.value }); }}>
              {#each office.tables as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
              {#if !office.tables.some((t) => t.kind === 'lone')}<option value="lone:{office.id}">Lone runners</option>{/if}
            </select>
          {/if}
          {#if problem}<p role="alert" class="problem">{problem}</p>{/if}
        </aside>
      {/if}
    </div>
  </div>
{/if}

<style>
  .gone { min-height: 100dvh; background: var(--dusk); display: grid; place-content: center; justify-items: center; gap: 14px; padding: 20px; text-align: center }
  .page { height: 100dvh; display: flex; flex-direction: column; color: var(--ink) }
  header { background: var(--night); color: var(--cream); padding: 12px clamp(16px, 2.4vw, 44px); display: flex; flex-wrap: wrap; align-items: center; gap: 8px 24px }
  .back { font-weight: 700; padding: 11px 0 }
  .title { font: 700 38px/1.1 'Pixelify Sans', monospace; color: var(--cream); background: none; border: 0; border-bottom: 2px dashed #ffffff40; padding: 0; field-sizing: content; max-width: 100% }
  header p { flex: 1 1 240px; font-size: 14px; color: #ddd3f2 }
  .main { flex: 1; min-height: 0; display: flex }
  main { flex: 1; overflow: auto; display: grid; padding: 40px 30px 30px; background: repeating-conic-gradient(color-mix(in srgb, var(--tile) 22%, #0000) 0 25%, color-mix(in srgb, var(--tile) 10%, #0000) 0 50%) 0 0 / 96px 96px }
  .tables { display: grid; gap: 34px; justify-content: space-evenly; align-content: space-evenly }
  section p { text-align: center; font-size: 15px; margin-top: 8px }
  aside { flex: 0 0 clamp(290px, 23vw, 380px); overflow-y: auto; background: var(--ink); color: var(--cream); padding: 26px clamp(16px, 1.6vw, 28px); display: flex; flex-direction: column; gap: 14px }
  .who { display: flex; gap: 18px; align-items: flex-end }
  .face { width: 96px; flex: none; padding: 6px }
  h2 { font-size: 26px }
  h3 { margin: 6px 0 0; font-size: 17px }
  .role, .doing, dd { overflow-wrap: anywhere }
  .doing { font-size: 18px }
  dl { margin: 0; display: grid; grid-template-columns: 72px minmax(0, 1fr); gap: 7px 12px; font-size: 15px }
  dt, .hint { color: #cfc8ec }
  dd { margin: 0 }
  .hint { font-size: 15px }
  label { font-weight: 700; font-size: 15px; margin-bottom: -8px }
  select { min-height: 46px; padding: 0 10px; background: var(--cream); color: var(--ink); border: 0; width: 100% }
  .problem { color: #ff9a6b; font-weight: 700 }
  @media (max-width: 860px) {
    .page { height: auto; min-height: 100dvh }
    .main { flex-direction: column }
    main { padding: 40px 16px 24px }
    .tables { grid-template-columns: minmax(0, 480px) !important }
    aside { flex: none }
  }
</style>
