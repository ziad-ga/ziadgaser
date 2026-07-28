// Reveals sections with the `glitch-in` animation, as if a CRT were drawing
// the page one block at a time.
//
// The reference did this with fixed CSS `animation-delay`s (`.delay-1`
// through `.delay-5`), which fire on load regardless of scroll position —
// so every section below the fold had already finished animating before a
// visitor could reach it. Instead: whatever is on screen at boot gets a
// timed stagger, and everything else waits for an IntersectionObserver.

const STAGGER_MS = 400;
const FIRST_DELAY_MS = 3500;

/** Svelte action. Put `use:bootReveal={index}` on each section. */
export function bootReveal(node: HTMLElement, index: number) {
  node.classList.add('boot-pending');

  let timer: ReturnType<typeof setTimeout> | undefined;
  let observer: IntersectionObserver | undefined;

  function reveal(): void {
    node.classList.remove('boot-pending');
    node.classList.add('boot-revealed');
  }

  // The reveal animation ends on `filter: brightness(1) blur(0)`, and
  // `animation-fill-mode: forwards` would keep that filter applied forever —
  // which pins a compositing layer on every section for the rest of the
  // session. Dropping the class once the animation is done returns the
  // element to its plain, already-visible default state.
  function cleanUp(): void {
    node.classList.remove('boot-revealed');
  }

  node.addEventListener('animationend', cleanUp, { once: true });

  // `getBoundingClientRect` rather than the observer alone: a section
  // already in view at mount should join the boot stagger, not pop in at
  // whatever moment the observer's first callback happens to fire.
  const inViewAtMount = node.getBoundingClientRect().top < window.innerHeight;

  if (inViewAtMount) {
    timer = setTimeout(reveal, FIRST_DELAY_MS + index * STAGGER_MS);
  } else if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal();
            observer?.disconnect();
          }
        }
      },
      // Fires slightly before the section's top edge arrives, so the
      // animation is already underway when it becomes readable.
      { rootMargin: '0px 0px -12% 0px' }
    );
    observer.observe(node);
  } else {
    reveal();
  }

  return {
    destroy(): void {
      clearTimeout(timer);
      observer?.disconnect();
      node.removeEventListener('animationend', cleanUp);
    },
  };
}
