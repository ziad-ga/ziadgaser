<script lang="ts">
  import type { SectionData, SiteContent } from '../../lib/view';
  import SectionHeader from './SectionHeader.svelte';

  let {
    section,
    narrative,
  }: { section: SectionData; narrative: SiteContent['site']['narrative'] } = $props();
</script>

<SectionHeader {section} />

<div class="border-outline bg-surface-container hard-shadow-lg relative border-4 p-8">
  <!-- Faux window chrome, pulled flush with the panel edges -->
  <header
    class="bg-surface-variant border-outline -mx-8 -mt-8 mb-6 flex items-center justify-between border-y-2 px-4 py-2"
  >
    <span class="text-on-surface-variant font-mono text-label-caps">{narrative.retroPath}</span>
    <span class="flex gap-2" aria-hidden="true">
      <span class="bg-outline size-3"></span>
      <span class="bg-outline size-3"></span>
      <span class="bg-primary-fixed size-3"></span>
    </span>
  </header>

  <div class="text-on-surface-variant font-body text-body-lg space-y-6">
    {#each narrative.paragraphs as paragraph (paragraph)}
      <p class="flex items-start gap-4">
        <span class="text-primary-fixed mt-1" aria-hidden="true">&gt;</span>
        <span>{paragraph}</span>
      </p>
    {/each}

    <p
      class="border-outline-variant text-body-md mt-6 flex items-start gap-4 border-t-2 border-dashed pt-6"
    >
      <span class="text-surface-tint mt-1" aria-hidden="true">#</span>
      <span>
        {narrative.aside}
        <span class="bg-primary-fixed cursor-blink ml-2 inline-block h-4 w-3 align-middle"></span>
      </span>
    </p>
  </div>
</div>
