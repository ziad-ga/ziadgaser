import type { APIRoute } from 'astro';
import { loadContent } from '../lib/content';

// The retro view needs the same content the professional view renders, but it
// is a client-side island — so the content has to reach it somehow.
//
// The obvious route (pass it as a prop to the controller island) serialises
// every string into the page's HTML a second time, next to the copy already
// rendered as markup. That nearly doubled the document, and it put the retro
// wording ("ACTIVE_CAMPAIGNS", "ACTIVE CAMPAIGNS") into the page source of a view
// that is supposed to be hidden.
//
// A prerendered JSON file instead: fetched in parallel with the retro chunk
// at transition time, so it costs the professional page nothing.
export const prerender = true;

export const GET: APIRoute = async () =>
  new Response(JSON.stringify(await loadContent()), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
