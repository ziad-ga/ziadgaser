// @ts-check
import { defineConfig } from 'astro/config';

import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  // `sitemap` covers pages only — it skips endpoints (content.json) and the
  // 404, so no filter is needed for a single-page site.
  integrations: [svelte(), mdx(), sitemap()],
  // The floating toolbar overlays page content, which makes full-page
  // screenshot comparisons against the reference designs unreliable.
  devToolbar: { enabled: false },
  build: {
    // Astro's default ('auto') inlines any stylesheet under ~4KB into the
    // document. That pulled the LAZY retro chunk's CSS — 9 @font-face rules
    // for Space Grotesk and Space Mono — straight into index.html, so the
    // hidden view's fonts were both disclosed in the page source and fetched
    // on a cold load. 'never' keeps every stylesheet a separate file, so the
    // retro CSS arrives with the retro chunk and nothing else.
    //
    // Costs nothing here: the main stylesheet is ~56KB, well over the inline
    // threshold, so it was always an external request anyway.
    inlineStylesheets: 'never',
  },
  vite: {
    plugins: [tailwindcss()],
  },
  site: 'https://ziadgaser.com',
});
