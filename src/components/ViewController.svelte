<script lang="ts">
  // Owns the transition between the two views.
  //
  // The professional view is Astro-rendered HTML that lives OUTSIDE this
  // island, so this component reaches it through `[data-professional-root]`
  // rather than rendering it — that is the whole point of the split: the
  // public page costs no hydration, and only the hidden path pays for JS.
  // The retro view, by contrast, is mounted here from a dynamic import.
  import { onMount, tick } from 'svelte';
  import type { Component } from 'svelte';
  import type { SiteContent } from '../lib/view';
  import { on, emit } from '../lib/ngxos/core/events';
  import { ngx } from '../lib/ngxos/core/store.svelte';
  import { closeTerminal } from '../lib/ngxos/core/kernel';
  import { scanSections } from '../lib/ngxos/navigation/section-registry';
  import { syncScripts } from '../lib/view/scripts';
  import {
    PANIC,
    RECOVERY,
    REDUCED,
    activeView,
    sleep,
    viewState,
  } from '../lib/view/controller.svelte';
  import BootLog from './BootLog.svelte';

  let RetroView: Component<{ content: SiteContent }> | null = $state(null);
  let content: SiteContent | null = $state(null);
  let curtain = $state(false);
  let flashCurtain = $state(false);

  const professionalRoot = () =>
    document.querySelector<HTMLElement>('[data-professional-root]');

  const PARKED_ID = 'data-parked-id';

  /** Hides or reveals a view tree, moving its element ids out of the way while
   *  hidden.
   *
   *  The outgoing view stays in the DOM — the professional tree is static HTML
   *  that is only ever `hidden` — and both views deliberately use the same
   *  section ids so `#portfolio` means the same thing in either. But an anchor
   *  resolves to the FIRST matching id in document order, which is the
   *  professional copy: while retro was up, clicking its nav updated the URL
   *  and then scrolled to a `display: none` element, i.e. did nothing.
   *
   *  Parking the hidden tree's ids leaves exactly one live set, so in-page
   *  anchors work in both views and the nav stays plain links (middle-click,
   *  copy-link and keyboard activation all keep working) rather than needing a
   *  scripted scroll handler. */
  function setTreeHidden(root: HTMLElement, hidden: boolean): void {
    root.hidden = hidden;

    if (hidden) {
      for (const el of root.querySelectorAll<HTMLElement>('[id]')) {
        el.setAttribute(PARKED_ID, el.id);
        el.removeAttribute('id');
      }

      return;
    }

    for (const el of root.querySelectorAll<HTMLElement>(`[${PARKED_ID}]`)) {
      const parked = el.getAttribute(PARKED_ID);

      if (parked) {
        el.id = parked;
      }

      el.removeAttribute(PARKED_ID);
    }
  }

  /** Chunk and content in parallel — see src/pages/content.json.ts for why the
   *  content is fetched rather than passed in as a prop. */
  async function loadRetro(): Promise<void> {
    const [component, data] = await Promise.all([
      RetroView ? RetroView : import('./retro/RetroView.svelte').then((mod) => mod.default),
      content ? content : fetch('/content.json').then((response) => response.json()),
    ]);

    RetroView = component;
    content = data;
  }

  /** Everything both transitions do once the incoming view is mounted, run
   *  while the curtain is still up so none of it is visible:
   *
   *   - closes the terminal, so the view you just switched to is what you see
   *     rather than the window you switched from;
   *   - resets scroll to the top, so the new view starts at its beginning
   *     instead of inheriting the outgoing view's scroll position;
   *   - rebuilds the section registry, since both views use the same section
   *     ids and `cd`/`j`/`k` would otherwise hold detached nodes.
   *
   *  The `tick()` + frame wait is what makes all three correct: the outgoing
   *  view is still in the DOM until Svelte has applied the state change and
   *  the browser has laid it out, so scanning early sees both views (and
   *  lists every section twice), and scrolling early gets clamped against
   *  the old document height. */
  async function settleIncomingView(): Promise<void> {
    closeTerminal();

    await tick();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

    // Explicitly instant: `html { scroll-behavior: smooth }` would otherwise
    // animate this, and the animation would still be running when the curtain
    // lifts — so you would watch the new view scroll itself to the top.
    window.scrollTo({ top: 0, behavior: 'instant' });

    emit('ngxos:content-swapped');
    scanSections();
  }

  async function toRetro(): Promise<void> {
    const reduced = ngx.reducedMotion;
    const root = professionalRoot();

    // Fetch starts immediately and overlaps the glitch, so the cut is not
    // waiting on the network.
    const loading = loadRetro();

    if (!reduced) {
      viewState.current = 'panicking';
      // `view-restoring` and `view-panicking` both set `animation` on this same
      // element, so they must never coexist — whichever rule sits later in
      // transitions.css would win and shadow the other. Dropping the restore
      // class here also covers a panic triggered mid-fade, which the
      // animationend cleanup below cannot.
      root?.classList.remove('view-restoring');
      root?.classList.add('view-panicking');
      await sleep(PANIC.glitchMs);
    }

    // Hard cut: curtain up, professional out, retro in — all behind black.
    flashCurtain = !reduced;
    curtain = true;
    await loading;

    root?.classList.remove('view-panicking');
    if (root) {
      setTreeHidden(root, true);
    }

    viewState.current = 'retro';
    await sleep(reduced ? REDUCED.cutMs : PANIC.cutMs);

    // Settle first, lift the curtain second — the terminal closing and the
    // scroll reset both happen out of sight.
    await settleIncomingView();

    curtain = false;
    flashCurtain = false;
  }

  async function toProfessional(): Promise<void> {
    const reduced = ngx.reducedMotion;
    const timing = reduced ? REDUCED : RECOVERY;

    // No glitch on the way out — see the note in transitions.css.
    curtain = true;
    await sleep(timing.cutMs);

    // Retro unmounts behind the curtain, and the boot log takes the screen.
    viewState.current = 'rebooting';
  }

  /** Called by BootLog once its last line has printed. */
  async function finishRecovery(): Promise<void> {
    const timing = ngx.reducedMotion ? REDUCED : RECOVERY;
    await sleep(timing.settleMs);

    const root = professionalRoot();

    if (root) {
      setTreeHidden(root, false);
    }

    viewState.current = 'professional';

    await settleIncomingView();

    if (root) {
      // Added after the settle, not before: the fade is ~320ms and the settle
      // costs a frame, so starting it earlier would burn part of the fade
      // behind the curtain.
      root.classList.remove('view-restoring');
      void root.offsetWidth;
      root.classList.add('view-restoring');

      // Dropped as soon as it has played. A finished animation still occupies
      // the `animation` property, so leaving this class on meant the next
      // kernel panic had its shake shadowed by a spent fade — the glitch
      // simply didn't happen on any transition after the first.
      root.addEventListener(
        'animationend',
        function handleFadeEnd(event) {
          // Guarded: `animationend` bubbles, and this tree has other animated
          // descendants (the blinking terminal caret, for one).
          if (event.target !== root || event.animationName !== 'view-fade-in') {
            return;
          }

          root.classList.remove('view-restoring');
          root.removeEventListener('animationend', handleFadeEnd);
        },
        false
      );
    }

    curtain = false;
  }

  async function transition(to: 'professional' | 'retro'): Promise<void> {
    // Re-entrancy guard: a second `./ziadgaser.sh` mid-panic would leave the
    // professional root hidden with no retro mounted.
    if (viewState.busy || activeView(viewState.current) === to) {
      return;
    }

    viewState.busy = true;

    try {
      if (to === 'retro') {
        await toRetro();
      } else {
        await toProfessional();
      }
    } finally {
      // For the recovery path `busy` is cleared by `finishRecovery` running
      // after the boot log, so release it only once the machine has settled.
      if (viewState.current !== 'rebooting') {
        viewState.busy = false;
      }
    }
  }

  // Keeps the registered script in step with the state, so `ls` never offers
  // the transition you are already in.
  $effect(() => {
    syncScripts(activeView(viewState.current));
  });

  onMount(() => {
    syncScripts('professional');

    return on('ngxos:view-change', (event) => {
      const to = (event.detail as { to?: string } | null)?.to;

      if (to === 'retro' || to === 'professional') {
        void transition(to);
      }
    });
  });
</script>

{#if viewState.current === 'retro' && RetroView && content}
  <RetroView {content} />
{/if}

{#if viewState.current === 'panicking'}
  <div class="view-tears" aria-hidden="true">
    <div class="view-tear"></div>
    <div class="view-tear"></div>
    <div class="view-tear"></div>
    <div class="view-tear"></div>
  </div>
{/if}

{#if curtain}
  <div class="view-curtain" class:view-curtain--flash={flashCurtain}>
    {#if viewState.current === 'rebooting'}
      <BootLog
        linePeriodMs={ngx.reducedMotion ? REDUCED.linePeriodMs : RECOVERY.linePeriodMs}
        onDone={() => {
          void finishRecovery().finally(() => {
            viewState.busy = false;
          });
        }}
      />
    {/if}
  </div>
{/if}
