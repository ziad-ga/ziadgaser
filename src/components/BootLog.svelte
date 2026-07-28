<script lang="ts">
  // systemd-style recovery log, typed one line at a time onto the black
  // curtain. Purely presentational — the controller decides when it starts
  // and how long it has; this only reports when it has finished so the
  // controller never cuts a line off mid-print.
  import { BOOT_LOG, sleep } from '../lib/view/controller.svelte';
  import { onMount } from 'svelte';

  let { linePeriodMs, onDone }: { linePeriodMs: number; onDone: () => void } = $props();

  let shown = $state(0);

  onMount(() => {
    let cancelled = false;

    (async () => {
      for (let index = 0; index < BOOT_LOG.length; index += 1) {
        if (cancelled) {
          return;
        }

        shown = index + 1;

        if (linePeriodMs > 0) {
          await sleep(linePeriodMs);
        }
      }

      if (!cancelled) {
        onDone();
      }
    })();

    return () => {
      cancelled = true;
    };
  });
</script>

<div class="boot-log" role="status" aria-live="polite">
  {#each BOOT_LOG.slice(0, shown) as line, index (index)}
    <p class="boot-log-line">
      {#if line.text === ''}
        &nbsp;
      {:else if line.ok}
        <span class="boot-log-ok">[  OK  ]</span> {line.text}
      {:else}
        {line.text}
      {/if}
    </p>
  {/each}
  <p class="boot-log-line"><span class="boot-log-cursor cursor-blink"></span></p>
</div>
