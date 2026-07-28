<script lang="ts">
  import type { SectionData } from '../../lib/view';
  import { label } from '../../lib/view';

  let { section }: { section: SectionData } = $props();
</script>

<div class="border-outline-variant flex items-end gap-4 border-b-2 border-dashed pb-2">
  <span class="text-outline font-mono text-label-caps mb-1 shrink-0">[{section.index}]</span>
  <h2
    class="text-primary-fixed font-display text-headline-md text-glow min-w-0 tracking-tight break-words uppercase"
  >
    {label(section.heading, 'retro')}
  </h2>
  {#if section.retroAside}
    <!-- Decorative annotation, and the retro headings are long
         (CONNECTION_ESTABLISHED) — on a phone it pushed the row past the
         viewport, so it only appears once there is room for it. -->
    <span class="text-surface-tint font-mono text-label-caps mb-1 ml-auto hidden shrink-0 sm:inline">
      {section.retroAside}
    </span>
  {/if}
</div>
