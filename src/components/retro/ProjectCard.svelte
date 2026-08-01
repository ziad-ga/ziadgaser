<script lang="ts">
  import type { ProjectData } from '../../lib/view';
  import { label } from '../../lib/view';
  import { attachLightbox } from '../../lib/lightbox';
  import { openReader } from '../../lib/reader';
  import MediaThumb from '../MediaThumb.svelte';
  import Icon from '../Icon.svelte';
  import { toneClasses } from './tone';

  let { project }: { project: ProjectData } = $props();

  const tone = $derived(toneClasses[project.retroTone]);

  // Same three-tile cap as the professional card, for the same reason: the
  // retro grid puts cards side by side, and extra thumb rows would make one
  // taller than its neighbours.
  const STRIP_LIMIT = 3;
  const strip = $derived(project.gallery.slice(0, STRIP_LIMIT));
  const hidden = $derived(project.gallery.length - strip.length);

  // The retro view is a Svelte island, so it wires the shared lightbox
  // directly instead of via a `<script>` tag. `attachLightbox` is reused so
  // the two views cannot drift in how they open it.
  function bindGallery(node: HTMLElement) {
    const detach = attachLightbox(node, project.gallery, 'retro');
    return { destroy: detach };
  }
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
        srcset={project.cover.srcset}
        sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
        width={project.cover.width}
        height={project.cover.height}
        alt={project.cover.alt}
        loading="lazy"
        decoding="async"
        class="monitor-dim h-full w-full object-contain"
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

  <!-- The retro view previously dropped `gallery` on the floor, so project
       media only existed in the professional view. Same strip, bevelled to
       match the monitor frames around it. -->
  {#if project.gallery.length > 0}
    <div
      class="border-outline-variant mx-2 mb-2 border-t-2 border-dashed pt-2"
      use:bindGallery
    >
      <p class="text-surface-tint font-mono text-label-caps mb-1 uppercase">&gt; MEDIA</p>
      <ul class="grid grid-cols-3 gap-2">
        {#each strip as item, i (i)}
          <li class="border-outline-variant bevel-recessed border-2">
            <MediaThumb
              {item}
              index={i}
              hiddenCount={i === strip.length - 1 ? hidden : 0}
              class="monitor-dim"
            />
          </li>
        {/each}
      </ul>
    </div>
  {/if}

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
      <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
        {#if project.hasDetail}
          <button
            type="button"
            class="font-mono text-label-caps inline-flex cursor-pointer items-center gap-2 transition-colors {tone.text} hover:text-primary"
            onclick={() => openReader({ id: project.id, title: project.retroTitle, view: 'retro' })}
          >
            <span class="text-glow">READ_LOG</span>
            <Icon name="arrow-outward" class="size-4 rotate-45" />
          </button>
        {/if}
        {#if project.link}
          <a
            href={project.link.href}
            class="text-surface-tint font-mono text-label-caps inline-flex items-center gap-2 transition-colors hover:text-primary"
          >
            <span>{label(project.link.label, 'retro')}</span>
            <Icon name="arrow-outward" class="size-4" />
          </a>
        {/if}
      </div>
    </div>
  </div>
</article>
