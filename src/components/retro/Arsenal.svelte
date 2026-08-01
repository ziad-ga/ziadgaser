<script lang="ts">
  import type { SectionData, StackGroup } from '../../lib/view';
  import { label } from '../../lib/view';
  import SectionHeader from './SectionHeader.svelte';
  import { toneClasses } from './tone';

  let { section, stack }: { section: SectionData; stack: StackGroup[] } = $props();
</script>

<SectionHeader {section} />

<!-- Three-up, not four: six groups over a 4-column grid leaves two orphans on a
     second row. Kept in step with the professional view's Arsenal. -->
<div class="grid grid-cols-1 gap-6 pt-4 md:grid-cols-2 lg:grid-cols-3">
  {#each stack as group (group.id)}
    {@const tone = toneClasses[group.tone]}
    <div class="border-surface-container-highest bg-surface-container hard-shadow border-4 p-1">
      <div
        class="bg-surface-variant border-outline mb-4 flex items-center justify-between border-b-2 px-2 py-1"
      >
        <span class="text-on-surface-variant font-mono text-label-caps">
          [{label(group.label, 'retro')}]
        </span>
        <span class="cursor-blink font-mono text-label-caps {tone.text}">_</span>
      </div>
      <ul class="text-on-surface-variant font-body space-y-4 px-4 pb-4">
        {#each group.items as item (item)}
          <li class="flex items-center gap-3">
            <span class="text-glow {tone.text}" aria-hidden="true">&gt;</span>
            <span>{item}</span>
          </li>
        {/each}
      </ul>
    </div>
  {/each}
</div>
