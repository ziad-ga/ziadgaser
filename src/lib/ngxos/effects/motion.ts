// Ported from nourgaser2.0 (src/lib/ngxos/effects/motion.ts) unchanged.
// Read by the kernel, the section scroll helpers, and both view transitions.
const QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  return window.matchMedia(QUERY).matches;
}

/** Calls `onChange` whenever the media query flips. Returns an unsubscribe. */
export function subscribeReducedMotion(onChange: (reduced: boolean) => void): () => void {
  const query = window.matchMedia(QUERY);
  const listener = () => onChange(query.matches);

  query.addEventListener('change', listener);

  return () => query.removeEventListener('change', listener);
}
