<script lang="ts">
  let full = $state(!!document.fullscreenElement);
  const toggle = () => (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
</script>

<svelte:document onfullscreenchange={() => (full = !!document.fullscreenElement)} />
<button class="light" onclick={toggle}>{full ? 'Exit full screen' : 'Full screen'}</button>
