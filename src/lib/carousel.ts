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

  // Hidden rather than disabled when everything already fits: controls for a
  // rail that cannot scroll are noise, not a disabled affordance.
  const syncControlVisibility = () => {
    if (controls) {
      controls.hidden = rail.scrollWidth - rail.clientWidth <= 1;
    }
  };

  const syncActive = () => {
    const railStart = rail.getBoundingClientRect().left;
    let closest = 0;
    let smallest = Infinity;

    items.forEach((item, i) => {
      const distance = Math.abs(item.getBoundingClientRect().left - railStart);

      if (distance < smallest) {
        smallest = distance;
        closest = i;
      }
    });

    dots.forEach((dot, i) => dot.setAttribute('aria-selected', String(i === closest)));

    if (prev) prev.disabled = rail.scrollLeft <= 1;
    if (next) next.disabled = rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 1;
  };

  const scrollByCard = (direction: 1 | -1) => {
    // Read the gap from computed style rather than hardcoding it — the two
    // views use different spacing tokens for the same rail.
    const gap = Number.parseFloat(getComputedStyle(rail).columnGap) || 0;

    rail.scrollBy({
      left: (items[0].getBoundingClientRect().width + gap) * direction,
      behavior: smoothOrInstant(),
    });
  };

  const onPrev = () => scrollByCard(-1);
  const onNext = () => scrollByCard(1);
  const onResize = () => {
    syncControlVisibility();
    syncActive();
  };

  const dotHandlers = dots.map((_, i) => () => {
    items[i]?.scrollIntoView({
      behavior: smoothOrInstant(),
      block: 'nearest',
      inline: 'start',
    });
  });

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
