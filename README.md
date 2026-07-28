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
