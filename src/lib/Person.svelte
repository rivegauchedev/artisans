<script lang="ts">
  import type { Status, Who } from '../../shared/types.ts';
  import { sprite, type View } from './sprite.ts';

  let { who, status, view = 'front', cap = '#e2574c' }: { who: Who; status: Status; view?: View; cap?: string } = $props();
  const s = $derived(sprite(who, status, view, cap));
</script>

<svg viewBox="0 0 20 22" shape-rendering="crispEdges" aria-hidden="true">
  {#each s.body as l}<path d={l.d} fill={l.fill} fill-opacity={l.opacity ?? 1} />{/each}
  <g class={s.mood}>
    {#each s.head as l}<path d={l.d} fill={l.fill} />{/each}
  </g>
  {#each s.front as l}<path class={l.anim} d={l.d} fill={l.fill} />{/each}
</svg>

<style>
  svg { display: block; width: 100%; aspect-ratio: 20 / 22; overflow: visible }
  .tapA { animation: tap 0.4s steps(1) infinite }
  .tapB { animation: tap 0.4s steps(1) -0.2s infinite }
  .snooze { animation: breathe 3s steps(2) infinite }
  .shake { animation: shake 0.5s steps(2) infinite }
  @keyframes tap { 50% { transform: translateY(-1px) } }
  @keyframes breathe { 50% { transform: translateY(0.5px) } }
  @keyframes shake { 25% { transform: translateX(-0.5px) } 75% { transform: translateX(0.5px) } }
  @media (prefers-reduced-motion: reduce) { .tapA, .tapB, .snooze, .shake { animation: none } }
</style>
