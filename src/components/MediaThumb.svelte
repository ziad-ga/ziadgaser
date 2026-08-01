<script lang="ts">
  // Svelte twin of MediaThumb.astro, for the retro view. The duplication is
  // the same trade as Icon.astro/Icon.svelte — one view is static HTML and the
  // other is a hydrated island, so neither can render the other's component.
  // Both lean on the shared `media-thumb*` classes in lightbox.css, which is
  // what actually keeps them looking and behaving alike.
  import type { MediaRef } from '../lib/view';

  let {
    item,
    index,
    hiddenCount = 0,
    class: className = '',
  }: { item: MediaRef; index: number; hiddenCount?: number; class?: string } = $props();

  const label = $derived(
    hiddenCount > 0
      ? `View all media, ${hiddenCount} more`
      : item.kind === 'video'
        ? `Play video: ${item.alt}`
        : `View image: ${item.alt}`
  );
</script>

<button type="button" class="media-thumb {className}" data-lightbox-item={index} aria-label={label}>
  {#if item.kind === 'video'}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video
      src={item.src}
      poster={item.poster}
      preload="metadata"
      muted
      playsinline
      tabindex="-1"
      aria-hidden="true"
    ></video>
  {:else}
    <img
      src={item.src}
      srcset={item.srcset}
      sizes="(min-width: 1024px) 11vw, (min-width: 768px) 17vw, 33vw"
      width={item.width}
      height={item.height}
      alt=""
      loading="lazy"
      decoding="async"
    />
  {/if}

  {#if hiddenCount > 0}
    <span class="media-thumb-more">+{hiddenCount}</span>
  {:else if item.kind === 'video'}
    <span class="media-thumb-badge">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M8 5v14l11-7z" />
      </svg>
    </span>
  {/if}
</button>
