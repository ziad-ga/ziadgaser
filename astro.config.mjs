// @ts-check
import { defineConfig } from 'astro/config';

import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  integrations: [svelte(), mdx()],
  // The floating toolbar overlays page content, which makes full-page
  // screenshot comparisons against the reference designs unreliable.
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwindcss()],
  },
  site: 'https://ziadgaser.sh',
});
