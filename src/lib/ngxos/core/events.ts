// Typed thin helpers over CustomEvent, dispatched on `document`.
//
// This is also how the terminal talks to the view controller. The two live
// in separate Astro islands, so they cannot share a module-level store —
// but they do share `document`, and ngxos already shipped this bus, so
// there is no reason to add a second state system alongside it.
export type NgxEventName =
  | 'ngxos:boot'
  | 'ngxos:terminal-open'
  | 'ngxos:terminal-close'
  | 'ngxos:section-focus'
  | 'ngxos:content-swapped'
  /** detail: { to: 'professional' | 'retro' } — requests a view transition. */
  | 'ngxos:view-change'
  /** detail: { view: 'professional' | 'retro' } — a transition finished. */
  | 'ngxos:view-changed';

export function emit(name: NgxEventName, detail?: unknown): void {
  document.dispatchEvent(new CustomEvent(name, { detail }));
}

export function on(name: NgxEventName, handler: (event: CustomEvent) => void): () => void {
  const listener = handler as EventListener;
  document.addEventListener(name, listener);

  return () => document.removeEventListener(name, listener);
}
