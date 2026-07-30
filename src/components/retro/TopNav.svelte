<script lang="ts">
  import type { SiteContent } from '../../lib/view';
  import { label } from '../../lib/view';
  import Icon from '../Icon.svelte';

  let { site }: { site: SiteContent['site'] } = $props();

  let menuOpen = $state(false);
</script>

<nav
  class="bg-surface border-surface-container-highest px-margin-mobile md:px-margin-desktop sticky top-0 flex h-16 w-full items-center justify-between border-b-4"
  style="z-index: var(--z-nav)"
>
  <a
    href="#top"
    class="text-primary-fixed bg-surface-container font-display text-headline-md border-2 border-t-(--color-outline) border-r-(--color-surface-tint) border-b-(--color-surface-tint) border-l-(--color-outline) px-2 tracking-tight uppercase"
  >
    <!-- Uppercased here rather than in content: the wordmark is `ziadgaser.sh`
         everywhere else, and only this view shouts. Matches the design, and the
         rest of the retro chrome. -->
    {site.wordmark}
  </a>

  <!-- Switches at `lg`, not `md`, for the same reason as the professional nav —
       but this bar is the tighter of the two: the bevelled buttons need 965px
       (175 wordmark + 742 buttons + 48 padding) against professional's 799, so
       at 768 it overlapped badly.
       The gap tightens to 8px between `lg` and `xl` to leave slack, because
       these labels come from content and a longer one would otherwise push the
       row back into the wordmark. -->
  <div class="hidden gap-2 lg:flex xl:gap-4">
    {#each site.nav as item (item.href)}
      <a
        href={item.href}
        class="text-surface-tint bg-surface-container hover:bg-surface-container-high bevel-raised font-mono text-label-caps cursor-pointer border-2 px-4 py-2 uppercase transition-none"
      >
        {label(item.label, 'retro')}
      </a>
    {/each}

    <a
      href="#contact"
      class="bg-secondary-container text-on-secondary-container hover:bg-secondary-fixed bevel-raised active:bevel-pressed text-glow font-mono text-label-caps box-glow flex cursor-pointer items-center border-[3px] px-4 py-2 uppercase transition-none"
    >
      {label(site.cta, 'retro')}
    </a>
  </div>

  <!-- Mobile disclosure. The reference's hamburger was decorative; this
       one opens a real panel. -->
  <button
    type="button"
    class="text-primary-fixed border-outline bg-surface-container border-2 p-1 lg:hidden"
    aria-expanded={menuOpen}
    aria-controls="retro-mobile-nav"
    onclick={() => (menuOpen = !menuOpen)}
  >
    <Icon name={menuOpen ? 'chevron-left' : 'menu'} class="size-6 {menuOpen ? 'rotate-90' : ''}" />
    <span class="sr-only">Toggle navigation</span>
  </button>

  {#if menuOpen}
    <div
      id="retro-mobile-nav"
      class="bg-surface-container-low border-outline px-margin-mobile absolute inset-x-0 top-full flex flex-col gap-2 border-x-4 border-b-4 py-4 lg:hidden"
    >
      {#each site.nav as item (item.href)}
        <a
          href={item.href}
          class="text-surface-tint bg-surface-container bevel-raised font-mono text-label-caps border-2 px-4 py-3 uppercase"
          onclick={() => (menuOpen = false)}
        >
          {label(item.label, 'retro')}
        </a>
      {/each}
      <a
        href="#contact"
        class="bg-secondary-container text-on-secondary-container bevel-raised font-mono text-label-caps border-[3px] px-4 py-3 text-center uppercase"
        onclick={() => (menuOpen = false)}
      >
        {label(site.cta, 'retro')}
      </a>
    </div>
  {/if}
</nav>
