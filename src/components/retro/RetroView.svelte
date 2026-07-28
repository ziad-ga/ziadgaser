<script lang="ts">
  // The hidden view. This module and everything it imports — including its
  // two fonts — are only fetched when `./ziadgaser.sh` runs, so a visitor
  // who never finds the terminal never downloads any of it.
  //
  // `data-view="retro"` on the wrapper is what re-skins every Tailwind
  // utility underneath: see the token scopes in src/styles/theme.css.
  import '@fontsource-variable/space-grotesk';
  import '@fontsource/space-mono/400.css';
  import '@fontsource/space-mono/700.css';

  import type { SiteContent } from '../../lib/view';
  import { label, section } from '../../lib/view';

  import CrtOverlay from './CrtOverlay.svelte';
  import TopNav from './TopNav.svelte';
  import Hero from './Hero.svelte';
  import Projects from './Projects.svelte';
  import Arsenal from './Arsenal.svelte';
  import Services from './Services.svelte';
  import Narrative from './Narrative.svelte';
  import Contact from './Contact.svelte';
  import SiteFooter from './SiteFooter.svelte';
  import { bootReveal } from './bootCascade';

  let { content }: { content: SiteContent } = $props();

  const { site, sections, projects, stack, services } = $derived(content);
</script>

<div
  data-view="retro"
  data-ngx-route="/"
  class="bg-background text-on-background font-body selection:bg-primary-fixed selection:text-on-primary-fixed flex min-h-screen flex-col"
>
  <CrtOverlay />

  <TopNav {site} />

  <main
    class="max-w-shell px-gutter relative z-10 mx-auto flex w-full grow flex-col gap-16 py-8"
  >
    <!-- The hero is index 0 of the boot cascade, so the page assembles from
         the top down the way a CRT would draw it. Marked as a section (with
         no visible header) so `cd hero` and `gg` reach the top. -->
    <div use:bootReveal={0}>
      <Hero {site} section={section(sections, 'hero')} />
    </div>

    <section
      id="portfolio"
      class="flex flex-col gap-6"
      data-ngx-section="portfolio"
      data-ngx-label={label(section(sections, 'portfolio').heading, 'retro')}
      use:bootReveal={1}
    >
      <Projects section={section(sections, 'portfolio')} {projects} />
    </section>

    <section
      id="arsenal"
      class="flex flex-col gap-6"
      data-ngx-section="arsenal"
      data-ngx-label={label(section(sections, 'arsenal').heading, 'retro')}
      use:bootReveal={2}
    >
      <Arsenal section={section(sections, 'arsenal')} {stack} />
    </section>

    <section
      id="services"
      class="flex flex-col gap-6"
      data-ngx-section="services"
      data-ngx-label={label(section(sections, 'services').heading, 'retro')}
      use:bootReveal={3}
    >
      <Services section={section(sections, 'services')} {services} />
    </section>

    <section
      id="about"
      class="flex flex-col gap-6"
      data-ngx-section="about"
      data-ngx-label={label(section(sections, 'about').heading, 'retro')}
      use:bootReveal={4}
    >
      <Narrative section={section(sections, 'about')} narrative={site.narrative} />
    </section>

    <section
      id="contact"
      class="mb-16 flex flex-col gap-6"
      data-ngx-section="contact"
      data-ngx-label={label(section(sections, 'contact').heading, 'retro')}
      use:bootReveal={5}
    >
      <Contact section={section(sections, 'contact')} contact={site.contact} />
    </section>
  </main>

  <SiteFooter footer={site.footer} section={section(sections, 'footer')} />
</div>
