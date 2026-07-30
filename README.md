# ziadgaser

A personal site with two complete visual identities for the same content, and a
hidden terminal that moves between them.

- **Professional** — the public view. Dark glassmorphism over a blueprint grid,
  Sora / Inter / JetBrains Mono, electric blue and cyan. Rendered statically.
- **Retro** — a hidden CRT/16-bit view. Bevelled panels, phosphor glow, a WebGL
  scanline overlay, Space Grotesk / Space Mono, neon lime and magenta. Loaded
  only if someone finds it.

The terminal is the only route between them: `./ziadgaser.sh` tears the
professional view down with a kernel panic, `./revert.sh` recovers it with a
boot log.

## Getting started

Requires [Bun](https://bun.sh) 1.1+.

```sh
bun install
bun run dev      # http://localhost:4321
```

| script | what it does |
| --- | --- |
| `bun run dev` | dev server with HMR |
| `bun run build` | static build to `dist/` |
| `bun run preview` | serve `dist/` — use this to check the real chunk loading |
| `bun run check` | `astro check` (TypeScript + Astro + Svelte diagnostics) |

Use `bun run build`, not `bun build` — the latter is Bun's own bundler and will
not run the script.

## Editing content

**All copy lives in `src/content/`. No component contains a user-facing
string.** Both views read the same entries, so adding real content never means
touching two places.

| file | holds |
| --- | --- |
| `src/content/data/site.yaml` | hero, nav, CTAs, about copy, contact, footer |
| `src/content/data/sections.yaml` | section headings and their numbers |
| `src/content/data/stack.yaml` | tech-tree groups and items |
| `src/content/data/services.yaml` | the three service cards |
| `src/content/projects/*.mdx` | one file per project |

Everything is schema-validated in `src/content.config.ts`, so a typo or a
missing field fails the build rather than rendering blank.

### Copy that differs per view

The two views rename the same things — "Chronicles" / "ACTIVE_CAMPAIGNS", "The
Narrative" / "SYSTEM_LOGS". Those fields take both:

```yaml
label:
  professional: Chronicles
  retro: ACTIVE_CAMPAIGNS # optional; falls back to the professional wording
```

`tone` works the same way: the palettes disagree about which accent suits which
card (professional runs cyan/red/blue where retro runs lime/magenta/cyan), so
entries can carry a `retroTone` override.

### Project media

Each project takes a `cover` plus any number of `gallery` entries. The card
shows the first **three** as a thumbnail strip and badges the remainder (`+4`);
clicking any tile opens a lightbox holding the whole set. The cap keeps a
project with twenty screenshots from growing its card taller than the ones
beside it.

Images go through Astro's asset pipeline (hashed, dimensions known at build
time). Videos cannot — the pipeline only handles images — so they live under
`public/` and are referenced by path:

```yaml
gallery:
  - src: ../../assets/projects/thing.webp   # image, via the pipeline
    alt: What it shows
  - video: /media/clip.mp4                  # video, from public/
    poster: ../../assets/projects/still.webp # optional still frame
    alt: What it shows
```

An entry needs **exactly one** of `src` or `video`; the schema rejects both or
neither, and `poster` is only valid on a video. Videos are not compressed or
transcoded by the build, so bring them already web-sized (H.264 MP4 or VP9
WebM). A video tile gets a play badge and, in the lightbox, native controls;
playback stops and the buffer is released when you navigate away or close.

The viewer is `src/lib/lightbox.ts` — plain DOM rather than a component,
because the professional view is static HTML and the retro view is Svelte, and
a framework-agnostic module is the one thing both can call. It is built on
`<dialog>`/`showModal()`, which supplies focus trapping, Escape-to-close and
page inertness for free. Arrow keys and horizontal swipe navigate; the strip
tiles are `<button>`s, so keyboard and screen-reader users get the same route
in.

### Icons

`icon` fields are validated against `src/lib/icons.ts`, which holds inline SVG
path data for the ~14 glyphs both views use. To add one, copy its `body` out of
`@iconify-json/material-symbols` (a devDependency kept purely as that source —
nothing imports it at runtime) into that map.

> **Everything currently in `src/content/` is placeholder copy** carried over
> from the reference designs, including the three project entries and the
> abstract SVG covers in `src/assets/projects/`.

## How it works

### One Tailwind theme, two palettes

Both views share every design token *name* and differ only in values, so the
same utility class renders either identity. `src/styles/theme.css` declares the
tokens; a `[data-view="retro"]` block overrides them. Tailwind v4 emits
utilities as `var(--token)` references, so overriding the variables re-skins
everything underneath at runtime — no duplicate config, no class swapping, and
both resolve correctly while the two views are briefly stacked mid-transition.

`theme.css` is the **single** Tailwind entry point. `@theme` and `@utility` are
only processed inside the root that imports `tailwindcss`, so the per-view layer
files (`professional.css`, `retro.css`, `ngxos.css`, `transitions.css`) are
imported from there rather than from a component, where Tailwind would silently
drop them.

### Static professional view, lazy retro view

The professional view is `.astro` — server-rendered HTML, no hydration. The
retro view is a Svelte component behind a dynamic import, mounted over the
professional DOM on transition. A visitor who never finds the terminal never
downloads it.

Two small `client:load` islands are always present: `NgxosRoot` (listening for
the ignition keybind) and `ViewController` (listening for the transition
event). Both keep their heavy parts — the terminal window, the retro view — in
lazy chunks. Verify with `bun preview` and the network panel: `TerminalWindow`
arrives when the terminal opens, `RetroView` and the retro fonts on the first
transition.

Content reaches the retro island through a prerendered `/content.json` rather
than as an island prop. Passing it as a prop serialised every string into the
page a second time (~12KB) and put the retro wording into the page source of a
view that is meant to be hidden — see `src/pages/content.json.ts`.

### The terminal

Ported from [nourgaser2.0](https://github.com/nourgaser/nourgaser2.0)'s `ngxos`
with permission — kernel, shell, scrollback, command history, zsh-style
menu-select tab completion, drag/resize, and `j`/`k` section navigation. That
project's theme catalog, neofetch, hints mode and power cycle are not included.

Open it with `` Ctrl+` `` or the blinking caret after the footer copyright. Then
`help`, or the hamburger in the terminal header.

`ls` lists the page's sections *and* virtual files. Virtual files are the one
subsystem added on top of ngxos, which had no file concept
(`src/lib/ngxos/navigation/files.ts`): they are what lets the way in be
*discovered* rather than documented. Exactly one transition script is registered
at a time — `ziadgaser.sh` while professional is up, `revert.sh` while retro is
— so `ls` doubles as a state readout and you can't run the transition you're
already in. `cat` prints a script; `./name`, `sh name` and `bash name` all run
one; a bare `name` suggests the `./` form, as a real shell would.

Everything the vim-style keys touch is gated behind opening the terminal once
(`ngx.active`), so `/`, `j` and `k` are not stolen from visitors who never
wanted a terminal.

### Transitions

Deliberately asymmetric (`src/lib/view/controller.svelte.ts`):

- **professional → retro**, ~1.4s: a kernel panic. Chromatic aberration from a
  single inherited `text-shadow`, position jitter, and four `backdrop-filter`
  tear bands, while the terminal prints a panic trace in sync. Then a hard cut.
- **retro → professional**, ~1.7s: system recovery. No glitch — glitching *into*
  the stable view would contradict what that view represents. Cut to black,
  systemd-style boot log, clean fade back.

Timings are all named constants in that file (`PANIC`, `RECOVERY`, `REDUCED`),
so pacing is tunable in one place.

Both honour `prefers-reduced-motion`, collapsing to a cut plus a short fade
while keeping the curtain and boot log. Both end by closing the terminal and
resetting scroll to the top, behind the curtain so neither is visible.

## Deployment

The site is a container serving static files behind the host's existing
`nginx-proxy` + `acme-companion` pair — the same runtime shape as
[nourgaser2.0](https://github.com/nourgaser/nourgaser2.0), which shares that
proxy convention.

The server is **arm64**; GitHub's runners are amd64. The image is published as a
multi-platform manifest (`linux/amd64,linux/arm64`) so the server finds an entry
it can run — without it, `docker compose pull` fails with *"no matching manifest
for linux/arm64/v8"*.

Cross-building is cheap here because the Astro output is architecture-neutral.
The Dockerfile pins the Bun/Astro stage with `FROM --platform=$BUILDPLATFORM`, so
it runs **once, natively on amd64**, and only the small nginx runtime layers are
built per platform — those just `COPY`, so they need no emulation. Building the
whole thing under QEMU instead would turn a ~12s build into minutes, and Bun in
particular is unreliable emulated.

The **image is built on GitHub's runners and pulled by the server**, not built
there:

```
push to main
     │
     ├─▶ build job (ubuntu-latest, amd64)
     │      bun install → astro check → astro build      (native, once)
     │      └─ nginx:alpine × {amd64, arm64}              (COPY only)
     │      push to ghcr.io/<owner>/ziadgaser:{latest,<sha>}
     │
     └─▶ deploy job (ubuntu-latest)
            ssh ──▶ docker compose pull && up -d   (pins the <sha> tag)
                         │
            nginx-proxy ◀┘  routes the domain, terminates TLS
```

| file | role |
| --- | --- |
| `Dockerfile` | two stages: Bun builder → `nginx:alpine` runtime (49MB) |
| `nginx/default.conf` | static serving, gzip, per-asset cache tiers |
| `compose.yml` | proxy wiring; `image` for the server, `build` for local |
| `.github/workflows/deploy.yml` | build → GHCR → ssh pull/restart |
| `.dockerignore` | keeps host `node_modules`/`dist`/`.git` out of the context |

TLS and host routing are **not** in this repo. The container serves plain HTTP
on :80; the proxy reads the `VIRTUAL_*` / `LETSENCRYPT_*` variables from
`compose.yml`. That's why there's no certbot, no port mapping and no TLS config
here.

### Why not a self-hosted runner

nourgaser2.0 uses one and builds in place. This repo doesn't, for two reasons:

- **A self-hosted runner on a public repo is a real hazard** — a pull request
  from a fork can execute code on the runner, i.e. on the server.
- **Nothing to gain.** Runners earn their keep for private-network access or
  heavy builds; this build is ~3s and 852KB. The server needs no toolchain, no
  source checkout and no build load — it pulls an image and swaps a container.

The deploy pins the commit SHA tag rather than `latest`, so re-running an old
workflow can't ship a newer image than the one it built.

### Server prerequisites (one-time)

- Docker, plus `nginx-proxy` + `acme-companion` attached to an external network
  named `nginx-proxy` (`docker network create nginx-proxy` if absent).
- A user whose SSH key is authorised for the deploy, and who can run `docker`.
- DNS for the domain pointed at the server.

Nothing else: the workflow creates `~/apps/ziadgaser/` and ships `compose.yml`
there itself.

### GitHub secrets and variables

**Secrets** (*Settings → Secrets and variables → Actions → Secrets*):

| secret | what |
| --- | --- |
| `SSH_HOST` | server hostname or IP |
| `SSH_USER` | deploy user |
| `SSH_KEY` | that user's **private** key (full PEM, including header/footer) |
| `SSH_KNOWN_HOSTS` | output of `ssh-keyscan -p 22 your.server` |
| `SSH_PORT` | optional; defaults to `22` |

`SSH_KNOWN_HOSTS` is pinned deliberately instead of using
`StrictHostKeyChecking=no`, so a changed host key fails the deploy rather than
being trusted silently.

No registry credential is needed on the server: the deploy logs in to GHCR with
the workflow's own short-lived `GITHUB_TOKEN` and logs out again, so the package
can stay private and no long-lived token is stored on the box.

**Variables** (same page, *Variables* tab) — all optional, since `compose.yml`
defaults to the real domain. Set them to keep the domain out of the repo:

| variable | example |
| --- | --- |
| `VIRTUAL_HOST` | `ziadgaser.com, www.ziadgaser.com` |
| `LETSENCRYPT_HOST` | `ziadgaser.com, www.ziadgaser.com` |
| `LETSENCRYPT_EMAIL` | `you@ziadgaser.com` |

### Before the first deploy

- **`site:` in `astro.config.mjs`** (`https://ziadgaser.com`) feeds the canonical
  link, the `og:` tags and the sitemap. `public/robots.txt` hardcodes the same
  host — change both together.
- The apex/`www` 301 lives in `nginx/default.conf`, not at the proxy.
- The `ziadgaser.sh` wordmark and copyright in `site.yaml` are the *brand* (and
  the filename you find in `ls`), independent of the `.com` domain. Change them
  only if you want the brand to match.

### Testing the real artifact locally

What nginx serves is exactly what CI produces, so the image is worth building
before you push. Either the container on its own:

```sh
docker build -t ziadgaser:test .
docker run --rm -p 8099:80 ziadgaser:test
# the headers that matter:
curl -I localhost:8099/                     # must-revalidate
curl -I localhost:8099/content.json         # must-revalidate  ← see below
curl -I localhost:8099/_astro/<any>.js      # immutable, 1y
curl -so /dev/null -w '%{http_code}\n' localhost:8099/nope   # 404
```

…or the whole compose stack, which also exercises the proxy wiring. It needs the
external network, and there is no port mapping (the proxy would normally provide
ingress), so reach it from inside the network:

```sh
docker network create nginx-proxy      # if you don't already have it
docker compose up -d --build           # `build` is why this works without GHCR
docker run --rm --network nginx-proxy curlimages/curl -sI http://app/
docker compose down
```

To reproduce what the arm64 server will actually run, build for its platform.
Your default builder uses the `docker` driver, which can't do multi-platform —
one target at a time works, and `--load` makes it runnable locally under
emulation:

```sh
docker buildx build --platform linux/arm64 -t ziadgaser:arm64 --load .
docker image inspect ziadgaser:arm64 --format '{{.Architecture}}'   # arm64
```

For the full multi-platform manifest, as CI produces it, you need a
`docker-container` builder:

```sh
docker buildx create --name multi --driver docker-container --use
docker buildx build --platform linux/amd64,linux/arm64 .
docker buildx rm multi
```

### Why not GitHub Pages

It would work — the build is fully static, no adapter, no server runtime. Two
reasons it isn't used here: the server and proxy already exist, and Pages gives
no control over response headers (see the `content.json` note below).

### Caching, and the one asset that must not be cached hard

Everything under `/_astro/` is content-hashed, so it's served `immutable` for a
year. `/content.json` is the **only** build output at a stable, un-hashed path —
so it's served `must-revalidate`. A hard-cached copy of it could otherwise be
paired with a freshly-hashed retro chunk after a deploy. That rule is an
exact-match `location` in `nginx/default.conf` so it wins over the regex blocks.

### Why not GitHub Pages

It would work — the build is fully static, no adapter, no server runtime. Two
reasons it isn't used here: the server, runner and proxy already exist, and Pages
gives no control over response headers (see the `content.json` note above).

If you ever do move to Pages, two things will bite:

- **`_astro/` and Jekyll.** Pages runs Jekyll on branch-based deploys, and
  Jekyll strips underscore-prefixed directories — which is where all the JS, CSS
  and fonts live. Needs `public/.nojekyll`. The Actions artifact flow bypasses
  Jekyll.
- **A `base` path silently breaks the retro view.** Deploying to
  `<user>.github.io/<repo>` needs `base:` set, and `ViewController.svelte`
  fetches `'/content.json'` as an absolute path. It would 404 and the retro view
  would never load, while the terminal reported success. Use an apex custom
  domain, or change that fetch to `` `${import.meta.env.BASE_URL}content.json` ``.

### Known cost: ~38KB of speculative retro fonts

A cold load fetches two Space Grotesk / Space Mono subsets (~38KB) that nothing
on the professional page uses. Chromium speculatively prefetches one subset per
family declared in a render-blocking stylesheet, and the retro chunk's CSS —
which carries those `@font-face` rules — is hoisted into the page by Astro even
though the chunk itself is lazy. `document.fonts` confirms the faces are never
activated.

The lazy split otherwise holds: on a cold load neither `RetroView.js`,
`TerminalWindow.js` nor `content.json` is requested. Fixing the last 38KB means
injecting the retro font CSS at transition time instead of importing it in
`RetroView.svelte` — doable, but `?url` imports don't rewrite the relative
`woff2` paths inside fontsource's CSS, so it needs care.

Related: `build.inlineStylesheets: 'never'` in `astro.config.mjs` exists because
Astro's default inlines sub-4KB stylesheets into the document, which put those
same retro `@font-face` rules into the page source of a view meant to be hidden.

## Working on this

### Two views share one document

The professional tree is never unmounted — it is only `hidden` — and the root
element permanently carries `data-view="professional"` while the retro view is a
`div` deep inside `body`. So anything keyed on "the page" has to account for both
views being present, and anything owned by the *root* cannot be reached with a
`[data-view="retro"] …` descendant selector at all. Four places already handle
this:

1. **Element ids** are parked to `data-parked-id` while a tree is hidden
   (`setTreeHidden` in `ViewController.svelte`). Without it, `#portfolio`
   resolves to the first match in document order — the hidden copy — and every
   nav link updates the URL while scrolling nowhere.
2. **The section registry** filters on visibility
   (`section-registry.ts`), or `ls` lists every section twice and `j`/`k` walk
   into an invisible tree.
3. **The registry rescan** waits for Svelte's flush *and* a frame, because the
   outgoing view is still laid out until then.
4. **The scrollbar** is keyed on `html:has([data-view='retro'])` in
   `theme.css`, because the page's scrollbar belongs to the root and a
   descendant selector never matches it.

If you add anything else id-based — a `<label for>`, an `aria-controls`, a
`:target` rule — it will need to survive the same condition. Same for anything
root-owned: the scrollbar, `color-scheme`, `overscroll-behavior`, viewport
`background-color`.

Two further traps in that scrollbar block, both of which silently reverted it to
the platform default: `::-webkit-scrollbar` rules do not resolve `var()`, and
setting the standard `scrollbar-color` anywhere Chromium can see it makes
Chromium ignore the `::-webkit-` pseudo-elements altogether — hence the literal
colours and the `@supports not selector(::-webkit-scrollbar)` gate.

### Scroll behaviour

`html { scroll-behavior: smooth }` is global. Any programmatic scroll that must
land immediately needs an explicit `behavior: 'instant'`, or it animates. This
also makes rapid successive `scrollTo` calls in tests interrupt each other and
never arrive.

### Layout

```
src/
  components/
    professional/   .astro — the public view
    retro/          .svelte — the hidden view
    ngxos/          terminal UI
    ViewController.svelte, BootLog.svelte, Icon.{astro,svelte}
  lib/
    ngxos/          terminal logic: core, commands, navigation, effects
    view/           transition state machine and the two .sh scripts
    content.ts      build-time collection loader (imports astro:content)
    view.ts         client-safe types and helpers
    icons.ts        inline SVG path data
  content/          all copy — see "Editing content"
  styles/           theme.css is the single Tailwind entry
  pages/            index.astro, content.json.ts
```

`lib/content.ts` and `lib/view.ts` are split on purpose: the former imports
`astro:content`, which only exists at build time, so the retro island imports
its types and helpers from the latter.

## Credits

`ngxos` — the terminal — is by [nourgaser](https://github.com/nourgaser), ported
from [nourgaser2.0](https://github.com/nourgaser/nourgaser2.0) with permission.
