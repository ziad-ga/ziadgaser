<script lang="ts">
  import type { SectionData, ServiceData } from '../../lib/view';
  import Icon from '../Icon.svelte';
  import SectionHeader from './SectionHeader.svelte';
  import { toneClasses } from './tone';

  let { section, services }: { section: SectionData; services: ServiceData[] } = $props();
</script>

<SectionHeader {section} />

<div class="grid grid-cols-1 gap-6 pt-4 md:grid-cols-3">
  {#each services as service (service.id)}
    {@const tone = toneClasses[service.retroTone]}
    <article
      class="border-outline bg-surface-container-low hard-shadow relative border-4 border-l-8 p-6 {tone.leftBorder}"
    >
      <Icon name={service.icon} class="text-glow mb-4 size-9 {tone.text}" />
      <h3 class="text-on-surface font-display text-headline-md mb-3 uppercase">{service.title}</h3>
      <p class="text-on-surface-variant font-body text-body-md">{service.body}</p>
    </article>
  {/each}
</div>
