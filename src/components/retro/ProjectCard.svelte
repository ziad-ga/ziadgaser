<script lang="ts">
  import type { ProjectData } from '../../lib/view';
  import { label } from '../../lib/view';
  import Icon from '../Icon.svelte';
  import { toneClasses } from './tone';

  let { project }: { project: ProjectData } = $props();

  const tone = $derived(toneClasses[project.retroTone]);
</script>

<article
  class="border-outline bg-surface hard-shadow-lg relative flex h-full flex-col border-4 transition-colors {tone.hoverBorder} group"
>
  <!-- Monitor bezel header -->
  <header
    class="bg-surface-variant border-outline-variant flex items-center justify-between border-b-2 px-2 py-1"
  >
    <span class="text-on-surface-variant font-mono text-label-caps">[{project.retroSlug}]</span>
    <Icon name={project.icon} class="size-4 {tone.text}" />
  </header>

  <!-- Recessed screen. Without cover art it becomes a label plate rather
       than an empty well, which is how the reference handled its missing
       second image. -->
  <div
    class="bg-surface-container-lowest border-outline-variant bevel-recessed m-2 h-48 border-2 border-b-2 p-2"
  >
    {#if project.cover}
      <!-- No mix-blend-screen here, unlike the reference: that was there to
           knock the background out of photographic covers, and it erases
           artwork that is already dark on dark. Grayscale-until-hover
           carries the same "inactive monitor" idea on its own. -->
      <img
        src={project.cover.src}
        width={project.cover.width}
        height={project.cover.height}
        alt={project.cover.alt}
        loading="lazy"
        decoding="async"
        class="h-full w-full object-cover grayscale transition-all group-hover:grayscale-0 motion-reduce:transition-none"
      />
    {:else}
      <div class="relative flex h-full w-full items-center justify-center overflow-hidden">
        <div class="absolute inset-0 {tone.fill} opacity-10"></div>
        <span class="font-display text-headline-md text-glow z-10 tracking-widest uppercase {tone.text}">
          NO_SIGNAL
        </span>
      </div>
    {/if}
  </div>

  <div class="bg-surface-container-low flex grow flex-col justify-between gap-4 p-4">
    <div>
      <h3
        class="text-on-surface font-display text-headline-md text-glow mb-4 uppercase {tone.hoverText}"
      >
        {project.retroTitle}
      </h3>

      <dl class="space-y-4">
        <div>
          <dt class="font-mono text-label-caps mb-1 uppercase {tone.text}">&gt; PROBLEM</dt>
          <dd class="text-on-surface-variant font-body text-body-md">{project.problem}</dd>
        </div>
        <div>
          <dt class="font-mono text-label-caps mb-1 uppercase {tone.text}">&gt; ARCHITECTURE</dt>
          <dd class="text-on-surface-variant font-body text-body-md">{project.architecture}</dd>
        </div>
      </dl>
    </div>

    <div class="border-outline-variant mt-4 border-t-2 border-dashed pt-4">
      <ul class="mb-4 flex flex-wrap gap-2">
        {#each project.stack as item (item)}
          <li class="bg-surface-bright border-outline font-mono text-label-caps border px-2 py-1 {tone.text}">
            {item.toUpperCase()}
          </li>
        {/each}
      </ul>
      <a
        href={project.link.href}
        class="font-mono text-label-caps inline-flex items-center gap-2 transition-colors {tone.text} hover:text-primary"
      >
        <span class="text-glow">{label(project.link.label, 'retro')}</span>
        <Icon name="arrow-outward" class="size-4" />
      </a>
    </div>
  </div>
</article>
