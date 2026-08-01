<script lang="ts">
  import type { SectionData, SiteContent } from '../../lib/view';
  import { label } from '../../lib/view';
  import Icon from '../Icon.svelte';

  let { site, section }: { site: SiteContent['site']; section: SectionData } = $props();

  const hero = $derived(site.hero);
</script>

<!-- The section marker lives on this element rather than the boot-cascade
     wrapper, matching the professional Hero — that way `#top` picks up the
     shared `scroll-margin-top` and the hero's top edge doesn't land under the
     sticky nav. -->
<section
  id="top"
  data-ngx-section={section.id}
  data-ngx-label={label(section.heading, 'retro')}
  class="border-outline bg-surface-container-low inner-shadow relative flex min-h-[500px] flex-col items-center justify-center overflow-hidden border-4 p-8 text-center"
>
  <!-- Bracket corners -->
  <div class="border-surface-tint absolute top-0 left-0 size-8 border-r-4 border-b-4"></div>
  <div class="border-surface-tint absolute top-0 right-0 size-8 border-b-4 border-l-4"></div>
  <div class="border-surface-tint absolute bottom-0 left-0 size-8 border-t-4 border-r-4"></div>
  <div class="border-surface-tint absolute right-0 bottom-0 size-8 border-t-4 border-l-4"></div>

  <div class="relative z-10 flex max-w-3xl flex-col items-center">
    <p
      class="border-outline bg-surface-container-highest mb-6 inline-flex items-center gap-2 border-2 px-3 py-1"
    >
      <span class="bg-primary-fixed cursor-blink text-primary-fixed box-glow size-3"></span>
      <span class="text-primary-fixed font-mono text-label-caps uppercase">
        {hero.availability}
      </span>
    </p>

    <h1
      class="text-primary-fixed font-display text-display-md md:text-display-lg text-glow mb-6 text-balance uppercase"
    >
      {hero.headlineLead}
      <br class="hidden md:block" />
      {hero.headlineAccent}
    </h1>

    <p class="text-on-surface-variant font-body text-body-lg mx-auto mb-10 max-w-2xl">
      {hero.body}
    </p>

    <div class="flex flex-col gap-6 sm:flex-row">
      <a
        href="#portfolio"
        class="bg-surface text-primary-fixed hover:bg-surface-bright bevel-raised active:bevel-pressed hard-shadow font-mono text-label-caps group flex cursor-pointer items-center justify-center gap-2 border-[3px] px-8 py-4 uppercase transition-none"
      >
        <span class="text-glow">{label(hero.primaryAction, 'retro')}</span>
        <Icon name="arrow-downward" class="size-4" />
      </a>
      <a
        href="#arsenal"
        class="bg-surface-container text-surface-tint border-outline hover:bg-surface-container-high hard-shadow font-mono text-label-caps flex cursor-pointer items-center justify-center border-[3px] px-8 py-4 text-center uppercase transition-none"
      >
        {label(hero.secondaryAction, 'retro')}
      </a>
    </div>
  </div>
</section>
