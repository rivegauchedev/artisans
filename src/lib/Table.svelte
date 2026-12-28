<script lang="ts">
  import { prefersReducedMotion } from 'svelte/motion';
  import { fade } from 'svelte/transition';
  import type { Person as Someone, Status } from '../../shared/types.ts';
  import Person from './Person.svelte';
  import { robeColor, type View } from './sprite.ts';
  import { COLOR, LABEL, NAMES, SEATS, type SeatedTable } from './words.ts';

  interface Props {
    table: SeatedTable;
    tags?: boolean;
    only?: Status | null;
    picked?: string | null;
    rename?: (name: string) => void;
    onhover: (person: Someone | null) => void;
    onpick: (person: Someone) => void;
  }
  let { table, tags = false, only = null, picked = null, rename, onhover, onpick }: Props = $props();

  // Seats that face the viewer fill first. The near side is used from the sixth person on.
  const SPOTS: [View, number][] = [['far', 50], ['left', 9.5], ['right', 90.5], ['far', 30], ['far', 70], ['near', 37], ['near', 63]];
  const cap = $derived(robeColor(table.people[0]?.who ?? 'apprentice'));
  const extra = $derived(table.people.length - SEATS);
  const seats = $derived(table.people.slice(0, SEATS).map((person, i) => {
    const [view, x] = SPOTS[i]!;
    const w = person.who === 'apprentice' ? 15.5 : view === 'far' && i > 0 ? 18 : 20, unit = w / 20;
    const y = view === 'far' ? (x === 50 ? 26 : 29.5) - 19 * unit : view === 'near' ? 50 : 56 - 22 * unit;
    return { person, view, style: `left:${x - w / 2}%;top:${y / 0.76}%;width:${w}%;z-index:${view === 'near' ? 3 : 2}` };
  }));

  /** A stepped oval, so the table keeps the pixel look. */
  function oval(cy: number, rx: number, ry: number): string {
    let d = '';
    for (let y = -ry; y < ry; y++) {
      const half = Math.round(rx * Math.sqrt(1 - ((y + 0.5) / ry) ** 2));
      d += `M${50 - half} ${cy + y}h${2 * half}v1h-${2 * half}z`;
    }
    return d;
  }
  const wood = [
    { d: oval(47, 37, 18), fill: '#0003' }, { d: 'M27 52h4v11h-4zM69 52h4v11h-4z', fill: '#4a2817' }, { d: oval(44, 34, 17), fill: '#6f3d22' },
    { d: oval(41, 34, 17), fill: '#d08d58' }, { d: oval(42, 33, 16), fill: '#a9673a' }, { d: oval(42, 27, 12), fill: '#b87343' },
  ];

  function commit(input: HTMLInputElement) {
    const name = input.value.trim();
    if (name !== table.name) rename?.(name);
    if (!name) input.value = table.name;
  }
</script>

<div class="table">
  <svg viewBox="0 0 100 76" shape-rendering="crispEdges" aria-hidden="true">
    {#each wood as l}<path d={l.d} fill={l.fill} />{/each}
  </svg>
  <div class="name">
    {#if rename}
      <input aria-label="Table name" title={table.name} value={table.name} maxlength="80" onchange={(e) => commit(e.currentTarget)} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}>
    {:else}
      <span title={table.name}>{table.name}</span>
    {/if}
  </div>
  {#each seats as { person, view, style } (person.id)}
    <button
      {style} class={{ dim: only && only !== person.status, near: view === 'near' }}
      aria-pressed={picked === person.id}
      aria-label="{NAMES[person.who]}, {LABEL[person.status]}, {person.doing}"
      onmouseenter={() => onhover(person)} onmouseleave={() => onhover(null)}
      onfocus={() => onhover(person)} onblur={() => onhover(null)} onclick={() => onpick(person)}
      transition:fade={{ duration: prefersReducedMotion.current ? 0 : 400 }}
    >
      {#if tags}<span class="tag" style:background={picked === person.id ? '#fff' : COLOR[person.status]}>{LABEL[person.status]}</span>{/if}
      <Person who={person.who} status={person.status} {view} {cap} />
    </button>
  {/each}
  {#if extra > 0}<span class="more">+{extra} more</span>{/if}
</div>

<style>
  .table { position: relative; width: 100%; aspect-ratio: 100 / 76; container-type: inline-size }
  svg { position: absolute; inset: 0; width: 100%; height: 100% }
  .name { position: absolute; left: 24%; width: 52%; top: 44%; height: 20%; display: flex; align-items: center; justify-content: center; z-index: 1 }
  .name span { background: #4a2817; color: #fff4e0; text-align: center; font-weight: 700; font-size: clamp(11px, 4.2cqi, 20px); line-height: 1.15; padding: 3px 8px; display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; border-bottom: 3px solid #4a2817 }
  .name input { width: 100%; min-height: 36px; border: 0; background: #4a2817; color: #fff4e0; text-align: center; text-overflow: ellipsis; font: 700 clamp(16px, 4.4cqi, 28px) 'Pixelify Sans', monospace; padding: 2px 8px }
  button { position: absolute; border: 0; padding: 0; background: none; cursor: pointer; transition: opacity 0.2s }
  .dim { opacity: 0.2 }
  .tag { position: absolute; left: 50%; bottom: calc(100% + 5px); transform: translateX(-50%); padding: 1px 7px; color: #231c3d; font: 700 14px/1.4 Figtree, sans-serif }
  .near .tag { bottom: auto; top: calc(100% + 3px) }
  .more { position: absolute; right: 2%; bottom: 0; background: #231c3d; color: #fff4e0; font-weight: 700; font-size: clamp(11px, 5cqi, 14px); padding: 2px 6px }
</style>
