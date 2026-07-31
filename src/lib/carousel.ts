// Scroll-snap rail behaviour, shared by both views.
//
// Extracted from the professional view's inline script when the retro view
// needed the same thing: the two were laid out differently (rail vs grid), so
// on a phone one swiped and the other stacked. Same reasoning as
// `lightbox.ts` — plain DOM, so the static view stays zero-hydration and the
// Svelte view can call it too.
//
// Progressive enhancement throughout: the rail is a plain `overflow-x: auto`
// container that works untouched. This only adds the arrows and dots, so a
// failure degrades to "no controls", never "no content".
const SELECTORS = {
  rail: '[data-carousel-rail]',
  controls: '[data-carousel-controls]',
  item: '[data-carousel-item]',
  dot: '[data-carousel-dot]',
  prev: '[data-carousel-prev]',
  next: '[data-carousel-next]',
} as const;

const smoothOrInstant = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

/** Wires one rail. Returns a detach function. */
export function attachCarousel(root: ParentNode): () => void {
  const rail = root.querySelector<HTMLElement>(SELECTORS.rail);
  const controls = root.querySelector<HTMLElement>(SELECTORS.controls);
  const items = Array.from(root.querySelectorAll<HTMLElement>(SELECTORS.item));
  const dots = Array.from(root.querySelectorAll<HTMLElement>(SELECTORS.dot));
  const prev = root.querySelector<HTMLButtonElement>(SELECTORS.prev);
  const next = root.querySelector<HTMLButtonElement>(SELECTORS.next);

  if (!rail || items.length === 0) {
    return () => {};
  }

  // Dots count PAGES, not items — the markup can only emit one dot per project,
  // but how many fit on screen is a runtime fact that changes at every
  // breakpoint (1 card on a phone, 2 at `md`, 3 at `lg`). Four projects with
  // three visible is two positions, not four: rendering a dot per item claimed
  // four destinations when only one step of travel existed.
  //
  // Measured rather than derived from a hardcoded breakpoint table, so the two
  // views' different widths and gaps stay a styling concern.
  const layout = () => {
    // Read the gap from computed style rather than hardcoding it — the two
    // views use different spacing tokens for the same rail.
    const gap = Number.parseFloat(getComputedStyle(rail).columnGap) || 0;
    const itemWidth = items[0].getBoundingClientRect().width;
    const maxScroll = rail.scrollWidth - rail.clientWidth;
    const perPage = Math.max(1, Math.round((rail.clientWidth + gap) / (itemWidth + gap)));

    return { maxScroll, pageCount: Math.max(1, Math.ceil(items.length / perPage)) };
  };

  /* Page targets are spread across the scrollable range instead of jumping to
     item `i * perPage`. With a partial last page, that item's offset lies past
     `maxScroll`; the browser clamps the scroll, and the position then reads back
     as an earlier page — so the dot you clicked would light up its neighbour.
     Interpolating over `maxScroll` makes the target and the position read back
     from it agree by construction. */
  const pageTarget = (page: number) => {
    const { maxScroll, pageCount } = layout();
    return pageCount < 2 ? 0 : (maxScroll * page) / (pageCount - 1);
  };

  const currentPage = () => {
    const { maxScroll, pageCount } = layout();

    if (pageCount < 2 || maxScroll <= 0) {
      return 0;
    }

    return Math.round((rail.scrollLeft / maxScroll) * (pageCount - 1));
  };

  // Hidden rather than disabled when everything already fits: controls for a
  // rail that cannot scroll are noise, not a disabled affordance.
  const syncControlVisibility = () => {
    if (controls) {
      controls.hidden = rail.scrollWidth - rail.clientWidth <= 1;
    }
  };

  const syncActive = () => {
    const { pageCount } = layout();
    const active = currentPage();

    dots.forEach((dot, i) => {
      // Surplus dots are hidden, not removed: the count goes back up when the
      // viewport narrows, and re-creating them would drop the markup's styling.
      dot.hidden = i >= pageCount;
      dot.setAttribute('aria-selected', String(i === active));
      // Relabelled here because the grouping is only known at runtime. The
      // markup labels each dot with a project title, which stops being true the
      // moment one dot covers three of them.
      dot.setAttribute('aria-label', `Page ${i + 1} of ${pageCount}`);
    });

    if (prev) prev.disabled = active <= 0;
    if (next) next.disabled = active >= pageCount - 1;
  };

  const goToPage = (page: number) => {
    const { pageCount } = layout();
    const clamped = Math.min(Math.max(page, 0), pageCount - 1);

    rail.scrollTo({ left: pageTarget(clamped), behavior: smoothOrInstant() });
  };

  // A page at a time, matching what the dots promise. Stepping by a single card
  // would leave the arrows and the dots disagreeing about where "next" is.
  const onPrev = () => goToPage(currentPage() - 1);
  const onNext = () => goToPage(currentPage() + 1);
  const onResize = () => {
    syncControlVisibility();
    syncActive();
  };

  const dotHandlers = dots.map((_, i) => () => goToPage(i));

  prev?.addEventListener('click', onPrev);
  next?.addEventListener('click', onNext);
  dots.forEach((dot, i) => dot.addEventListener('click', dotHandlers[i]));
  rail.addEventListener('scroll', syncActive, { passive: true });
  window.addEventListener('resize', onResize);

  syncControlVisibility();
  syncActive();

  return () => {
    prev?.removeEventListener('click', onPrev);
    next?.removeEventListener('click', onNext);
    dots.forEach((dot, i) => dot.removeEventListener('click', dotHandlers[i]));
    rail.removeEventListener('scroll', syncActive);
    window.removeEventListener('resize', onResize);
  };
}

/** Wires every rail under `root`. */
export function attachCarousels(root: ParentNode = document): () => void {
  const detachers = Array.from(root.querySelectorAll<HTMLElement>('[data-carousel]')).map(
    attachCarousel
  );

  return () => detachers.forEach((detach) => detach());
}
