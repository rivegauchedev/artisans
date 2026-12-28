<script lang="ts">
  import type { Snapshot, Status } from '../shared/types.ts';
  import FullScreen from './lib/FullScreen.svelte';
  import { live, officeLink } from './lib/live.svelte.ts';
  import Person from './lib/Person.svelte';
  import Room from './lib/Room.svelte';
  import { robeColor } from './lib/sprite.ts';
  import { ago, COLOR, counts, everyone, fit, LABEL, ORDER, WALLS } from './lib/words.ts';

  let { snapshot }: { snapshot: Snapshot } = $props();
  let only = $state<Status | null>(null);
  let width = $state(1000), height = $state(700);

  const total = $derived(counts(everyone(snapshot.offices)));
  const cols = $derived(width < 760 ? 1 : fit(snapshot.offices.length, width, height, 1.45, 14).cols);
  /** The last office takes the rest of its row, so the building has no hole. */
  const span = $derived(cols - ((snapshot.offices.length - 1) % cols));
  const queue = $derived(snapshot.offices
    .flatMap((office) => office.tables.flatMap((table) => table.people.filter((p) => p.status === 'blocked' || (p.status === 'done' && !p.agentType)).map((person) => ({ office, table, person }))))
    .sort((a, b) => a.person.status.localeCompare(b.person.status) || a.person.since - b.person.since));
</script>

<div class="page">
  <header>
    <h1>Artisans</h1>
    <div class="filters">
      {#each ORDER as s}
        <button aria-pressed={only === s} style:background={only === s ? COLOR[s] : '#1d1839'} style:color={only === s ? '#1d1839' : COLOR[s]} onclick={() => (only = only === s ? null : s)}><span>{total[s]}</span> {s}</button>
      {/each}
      {#if snapshot.hidden}<a class="hidden" href="#/setup">{snapshot.hidden} long asleep, hidden</a>{/if}
    </div>
    <a href="#/setup">Settings</a>
    <FullScreen />
  </header>
  <div class="main">
    <main>
      <div class="roof"></div><div class="eave"></div>
      <div class="rooms" style:grid-template-columns="repeat({cols}, minmax(0, 1fr))" bind:clientWidth={width} bind:clientHeight={height}>
        {#each snapshot.offices as office, i (office.id)}
          <Room {office} {only} span={i === snapshot.offices.length - 1 ? span : 1} colors={WALLS[i % WALLS.length]!} />
        {:else}
          <p class="empty">Nobody is in. Start a Claude session and it will show up here.</p>
        {/each}
      </div>
    </main>
    <aside>
      <h2>Needs you</h2>
      <div class="queue">
        {#each queue as { office, table, person } (person.id)}
          <a href={officeLink(office.id, person.id)}>
            <span class="face"><Person who={person.who} status={person.status} cap={robeColor(table.people[0]!.who)} /></span>
            <span class="text">
              <strong style:color={COLOR[person.status]}>{LABEL[person.status]} {ago(person.since, live.now)}</strong>
              <span class="doing">{person.doing}</span>
              <small>{office.name}, {table.kind === 'lone' ? person.title : table.name}</small>
            </span>
          </a>
        {:else}
          <p>All quiet. Nobody is waiting for you.</p>
        {/each}
      </div>
    </aside>
  </div>
</div>

<style>
  .page { height: 100dvh; background: var(--dusk); padding: 20px clamp(16px, 2.4vw, 44px) 0; display: flex; flex-direction: column; gap: 16px }
  header { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 28px }
  h1 { font-size: 44px; line-height: 1 }
  h2 { font-size: 28px }
  .filters { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; flex-grow: 1 }
  .filters button { min-height: 44px; border: 0; padding: 0 16px; font-weight: 700 }
  .filters span { font-size: 20px }
  .hidden { padding: 10px; color: #ddd3f2 }
  .main { flex: 1; min-height: 0; display: flex; gap: 24px }
  main { flex: 1; display: flex; flex-direction: column; min-height: 0 }
  .roof { height: 20px; margin: 0 14px; background: #7c2f3c; flex: none }
  .eave { height: 12px; background: #a8434a; flex: none }
  .rooms { flex: 1; min-height: 0; overflow-y: auto; background: #57293f; padding: 12px; display: grid; gap: 12px; grid-auto-rows: minmax(250px, 1fr) }
  .empty { align-self: center; text-align: center; font-size: 20px; padding: 40px 20px }
  aside { flex: 0 0 clamp(250px, 19vw, 340px); display: flex; flex-direction: column; gap: 8px; min-height: 0 }
  .queue { overflow-y: auto; padding-bottom: 20px }
  .queue a { display: flex; gap: 12px; align-items: center; padding: 10px 0; text-decoration: none; border-top: 2px solid #ffffff2e }
  .face { width: 50px; flex: none; padding: 4px }
  .text { display: grid }
  .doing { display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere }
  small { font-size: 14px; color: #ddd3f2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
  @media (max-width: 860px) {
    .page { height: auto; min-height: 100dvh }
    .main { flex-direction: column-reverse; justify-content: flex-end }
    main { flex: none }
    .rooms { overflow: visible; grid-auto-rows: 340px }
    aside { flex: none }
    .queue { max-height: 40vh }
  }
</style>
