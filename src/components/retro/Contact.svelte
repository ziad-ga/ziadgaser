<script lang="ts">
  import type { SectionData, SiteContent } from '../../lib/view';
  import { isExternal, label } from '../../lib/view';
  import Icon from '../Icon.svelte';
  import SectionHeader from './SectionHeader.svelte';
  import { toneClasses } from './tone';

  let {
    section,
    contact,
  }: { section: SectionData; contact: SiteContent['site']['contact'] } = $props();
</script>

<SectionHeader {section} />

<div class="border-outline bg-surface-container-low inner-shadow relative border-4 p-12 text-center">
  <h3 class="text-on-surface font-display text-display-md mb-6 uppercase">{contact.headline}</h3>

  <p
    class="border-secondary-container bg-surface-container-highest mb-10 inline-flex items-center gap-2 border-2 px-4 py-2"
  >
    <span class="bg-secondary-container cursor-blink text-secondary-container box-glow size-3"></span>
    <span class="text-secondary-container font-mono text-label-caps uppercase">
      {contact.availability}
    </span>
  </p>

  <div class="flex flex-col justify-center gap-6 sm:flex-row">
    <!-- Raised, like every other button in this view. The reference gave
         this one an inverted (inset) bevel at rest, which read as a
         permanently pressed button. -->
    <a
      href={`mailto:${contact.email}`}
      class="bg-primary text-on-primary hover:bg-primary-fixed bevel-raised active:bevel-pressed hard-shadow font-mono text-label-caps flex cursor-pointer items-center justify-center gap-3 border-[3px] px-8 py-4 uppercase transition-none"
    >
      <Icon name="mail" class="size-5" />
      <span>{label(contact.action, 'retro')}</span>
    </a>
  </div>

  <ul class="mt-12 flex justify-center gap-12">
    {#each contact.socials as social (social.label)}
      {@const tone = toneClasses[social.tone]}
      <li>
        <a
          href={social.href}
          target={isExternal(social.href) ? '_blank' : undefined}
          rel={isExternal(social.href) ? 'me noopener noreferrer' : undefined}
          class="text-on-surface-variant group flex flex-col items-center transition-colors {tone.hoverText}"
        >
          <Icon
            name={social.icon}
            class="group-hover:text-glow mb-2 size-9 transition-transform group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
          />
          <span
            class="bg-surface-container border-outline font-mono text-label-caps border px-2 py-1 uppercase"
          >
            {social.label}
          </span>
        </a>
      </li>
    {/each}
  </ul>
</div>
