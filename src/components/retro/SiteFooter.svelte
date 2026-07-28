<script lang="ts">
  import type { SectionData, SiteContent } from '../../lib/view';
  import { label } from '../../lib/view';

  let {
    footer,
    section,
  }: { footer: SiteContent['site']['footer']; section: SectionData } = $props();
</script>

<footer
  class="border-surface-container-highest bg-surface-container-lowest px-margin-mobile md:px-margin-desktop relative mt-auto flex w-full flex-col items-center justify-between gap-4 border-t-4 py-4 shadow-[inset_0_2px_4px_rgb(0_0_0/0.5)] md:flex-row"
  style="z-index: var(--z-nav)"
  data-ngx-section={section.id}
  data-ngx-label={label(section.heading, 'retro')}
>
  <div class="flex flex-col items-center gap-1 text-center md:items-start md:text-left">
    <p class="text-surface-tint font-mono text-label-caps flex items-center gap-1">
      {label(footer.copyright, 'retro')}
      <!-- Same easter egg as the professional footer, so the way back out is
           where the way in was. -->
      <button
        type="button"
        data-ngx-command="terminal"
        class="text-primary-fixed cursor-blink text-glow focus-visible:outline-primary-fixed -my-1 inline-block cursor-pointer px-1 py-1 align-middle focus-visible:outline-2 focus-visible:outline-offset-2"
        aria-label="Open terminal"
      >
        _
      </button>
    </p>

    <p class="text-outline font-mono text-label-xs">
      <a
        href={footer.poweredBy.href}
        target="_blank"
        rel="noopener noreferrer"
        class="hover:text-primary-fixed transition-colors"
      >
        {label(footer.poweredBy.label, 'retro')}
      </a>
    </p>
  </div>

  <nav aria-label="Meta">
    <ul class="flex flex-wrap justify-center gap-6">
      <!-- Keyed by label, not href: the placeholder links all point at '#'
           until they have real targets, and duplicate keys break the each
           block outright. -->
      {#each footer.links as link (link.label)}
        <li>
          <a
            href={link.href}
            class="text-on-surface-variant hover:text-primary-fixed font-mono text-label-caps transition-colors"
          >
            {link.label}
          </a>
        </li>
      {/each}
    </ul>
  </nav>

  <div class="hidden gap-6 lg:flex">
    {#each footer.readouts as readout (readout)}
      <span class="text-on-surface-variant font-mono text-label-caps cursor-default">
        {readout}
      </span>
    {/each}
    <span
      class="text-primary-fixed font-mono text-label-caps text-glow flex cursor-default items-center gap-1 font-bold"
    >
      UPLINK: ACTIVE
      <span class="bg-primary-fixed cursor-blink inline-block h-3 w-2"></span>
    </span>
  </div>
</footer>
