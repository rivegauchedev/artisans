<script lang="ts">
  import Building from './Building.svelte';
  import Office from './Office.svelte';
  import Setup from './Setup.svelte';
  import { connect, live } from './lib/live.svelte.ts';
  import { everyone } from './lib/words.ts';

  let hash = $state(location.hash);
  const parts = $derived(hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent));
  const blocked = $derived(everyone(live.snapshot?.offices ?? []).filter((p) => p.status === 'blocked').length);
  connect();
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />
<svelte:head><title>{blocked ? `(${blocked}) ` : ''}Artisans</title></svelte:head>

{#if live.lost}<p class="lost" role="alert">Lost touch with the Artisans server. Is it still running? Trying again...</p>{/if}
{#if live.snapshot}
  {#if !live.snapshot.ready || parts[0] === 'setup'}
    <Setup />
  {:else if parts[0] === 'office' && parts[1]}
    <Office id={parts[1]} person={parts[2]} snapshot={live.snapshot} />
  {:else}
    <Building snapshot={live.snapshot} />
  {/if}
{:else if !live.lost}
  <p class="wait">Opening the building...</p>
{/if}

<style>
  .lost { position: fixed; z-index: 20; left: 0; right: 0; bottom: 0; background: #ff9a6b; color: #231c3d; padding: 12px 20px; font-weight: 700; text-align: center }
  .wait { padding: 40px; font-size: 20px }
</style>
