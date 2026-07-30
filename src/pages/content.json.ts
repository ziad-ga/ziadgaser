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
      // Must revalidate, and deliberately NOT `max-age=3600`.
      //
      // This is the only build output served from a stable, un-hashed path, so
      // a cached copy can outlive the hashed retro chunk it belongs with.
      // `nginx/default.conf` already enforces revalidation in production — but
      // it used to say `max-age=3600` here, which meant the two disagreed and
      // in dev (no nginx) the browser served an hour-stale retro view after
      // every content edit. Keep this in step with the nginx rule.
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
