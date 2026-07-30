<script lang="ts">
  import type { ProjectData, SectionData } from '../../lib/view';
  import { attachCarousel } from '../../lib/carousel';
  import Icon from '../Icon.svelte';
  import SectionHeader from './SectionHeader.svelte';
  import ProjectCard from './ProjectCard.svelte';

  let { section, projects }: { section: SectionData; projects: ProjectData[] } = $props();

  // Same scroll-snap rail as the professional view, running the same shared
  // module. It was a plain grid, which meant a phone stacked the cards here
  // while the professional view swiped through them — the layouts disagreed
  // on the one viewport where it matters most. The reference retro design did
  // have arrows and dots; they're back, bevelled to match.
  function bindCarousel(node: HTMLElement) {
    return { destroy: attachCarousel(node) };
  }
</script>

<SectionHeader {section} />

<div class="relative pt-4" data-carousel use:bindCarousel>
  <ul
    class="scrollbar-hidden flex snap-x snap-mandatory gap-8 overflow-x-auto pb-8"
    data-carousel-rail
  >
    {#each projects as project (project.id)}
      <li
        class="w-full shrink-0 snap-center md:w-[calc(50%-1rem)] lg:w-[calc(33.333%-1.333rem)]"
        data-carousel-item
      >
        <ProjectCard {project} />
      </li>
    {/each}
  </ul>

  <div class="mt-4 flex justify-center gap-6" data-carousel-controls hidden>
    <button
      type="button"
      class="bg-surface-container text-surface-tint hover:bg-surface-bright bevel-raised active:bevel-pressed hard-shadow flex size-12 cursor-pointer items-center justify-center border-[3px] transition-none disabled:opacity-40"
      data-carousel-prev
      aria-label="Previous campaign"
    >
      <Icon name="chevron-left" class="size-6" />
    </button>

    <div
      class="bg-surface-container-lowest border-outline-variant flex items-center gap-3 border-2 px-4"
      role="tablist"
      aria-label="Campaign"
    >
      {#each projects as project, i (project.id)}
        <button
          type="button"
          class="bg-outline-variant aria-selected:bg-primary-fixed aria-selected:text-primary-fixed aria-selected:box-glow size-3 cursor-pointer"
          data-carousel-dot
          role="tab"
          aria-selected={i === 0}
          aria-label={project.retroTitle}
        ></button>
      {/each}
    </div>

    <button
      type="button"
      class="bg-surface-container text-surface-tint hover:bg-surface-bright bevel-raised active:bevel-pressed hard-shadow flex size-12 cursor-pointer items-center justify-center border-[3px] transition-none disabled:opacity-40"
      data-carousel-next
      aria-label="Next campaign"
    >
      <Icon name="chevron-right" class="size-6" />
    </button>
  </div>
</div>
