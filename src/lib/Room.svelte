<script lang="ts">
  import type { Office, Person, Status } from '../../shared/types.ts';
  import { live, officeLink } from './live.svelte.ts';
  import Table from './Table.svelte';
  import { ago, COLOR, fit, LABEL, NAMES, seated, summary, terminal } from './words.ts';

  let { office, only, span, colors }: { office: Office; only: Status | null; span: number; colors: { wall: string; floor: string } } = $props();
  let width = $state(400), height = $state(200);
  let tipId = $state<string | null>(null);

  const people = $derived(office.tables.flatMap((t) => t.people));
  const tables = $derived(seated(office.tables));
  const plan = $derived(fit(tables.length, width - 20, height - 20, 100 / 76, 8));
  const tip = $derived(people.find((p) => p.id === tipId));
  const lit = $derived(people.some((p) => p.status === 'working'));
  const go = (p: Person) => (location.hash = officeLink(office.id, p.id));
</script>

<section style:background={colors.wall} style:grid-column="span {span}">
  <div class="wall">
    <div class="sign"><h2>{office.name}</h2><p>{summary(people)}</p></div>
    <div class="windows" aria-hidden="true">{#each { length: 3 }}<i class={{ lit }}></i>{/each}</div>
    <a href={officeLink(office.id)} aria-label="Enter {office.name}">Enter</a>
  </div>
  <div class="floor" style:--tile={colors.floor} bind:clientWidth={width} bind:clientHeight={height}>
    <div class="tables" style:grid-template-columns="repeat({plan.cols}, {Math.floor(Math.min(plan.size, 460))}px)">
      {#each tables as table (table.key)}
        <Table {table} {only} onhover={(p) => (tipId = p?.id ?? null)} onpick={go} />
      {/each}
    </div>
  </div>
  {#if tip}
    <div class="tip">
      <div class="top"><strong>{NAMES[tip.who]}: {tip.title}</strong><strong style:color={COLOR[tip.status]}>{LABEL[tip.status]} {ago(tip.since, live.now)}</strong></div>
      <div class="line">{tip.doing}</div>
      <div class="line proc">PID {tip.proc.pid}, terminal {terminal(tip)}{tip.proc.tmux ? `, tmux ${tip.proc.tmux}` : ''}, {tip.proc.config}</div>
    </div>
  {/if}
</section>

<style>
  section { position: relative; color: var(--ink); display: flex; flex-direction: column; min-height: 0; overflow: hidden; container-type: inline-size }
  .wall { display: flex; align-items: center; gap: 14px; padding: 10px 14px; min-height: 76px }
  .sign { flex: 1 1 auto }
  h2 { font-size: 26px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
  p { font-size: 14px }
  .windows { display: flex; gap: 14px; flex: 0 1 auto; overflow: hidden; height: 44px; flex-wrap: wrap }
  i { width: 64px; height: 44px; border: 5px solid var(--cream); background: linear-gradient(90deg, #0000 45%, var(--cream) 45% 55%, #0000 55%), linear-gradient(#0000 43%, var(--cream) 43% 57%, #0000 57%), #3b3568 }
  .lit { background: linear-gradient(90deg, #0000 45%, var(--cream) 45% 55%, #0000 55%), linear-gradient(#0000 43%, var(--cream) 43% 57%, #0000 57%), var(--gold) }
  @container (max-width: 480px) { .windows { display: none } }
  .wall a { flex: none; background: var(--ink); padding: 11px 16px; text-decoration: none; font-weight: 700 }
  .floor { flex: 1; min-height: 0; overflow: hidden; border-top: 6px solid #231c3d40; background: repeating-conic-gradient(color-mix(in srgb, var(--tile) 33%, #0000) 0 25%, color-mix(in srgb, var(--tile) 20%, #0000) 0 50%) 0 0 / 56px 56px; display: grid; place-items: center; padding: 10px }
  .tables { display: grid; gap: 8px; justify-content: space-evenly; align-content: space-evenly; width: 100%; height: 100% }
  .tip { position: absolute; inset: 0 0 auto; z-index: 5; pointer-events: none; background: var(--ink); color: var(--cream); padding: 10px 14px; min-height: 82px }
  .top { display: flex; justify-content: space-between; gap: 14px }
  .top strong:first-child, .line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
  .top strong:last-child { flex: none }
  .line { font-size: 15px }
  .proc { font-size: 14px; color: #cfc8ec }
</style>
