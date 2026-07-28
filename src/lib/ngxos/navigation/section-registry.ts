// Scans the live DOM for `[data-ngx-section]` markers and keeps a
// module-level cache the commands can read synchronously (`ls`, `cd`).
//
// Ported from nourgaser2.0. The `ngxos:content-swapped` re-scan matters far
// more here than it did there: swapping the whole view replaces every
// section element, so the cache must be rebuilt or `cd`/`j`/`k` would hold
// references to detached nodes from the previous view.
import { on } from '../core/events';
import { ngx } from '../core/store.svelte';
import { normalizeRoutePath } from './routes';

export interface SectionRecord {
  id: string;
  label: string;
  route: string;
  el: HTMLElement;
  focusable: boolean;
}

let cache: SectionRecord[] = [];
let subscribed = false;

// The `on()` subscription touches `document` immediately, which breaks
// Astro's prerender pass (this module is transitively imported by a client
// component, and Node has no `document`). Deferred until the first real scan.
function ensureSubscribed(): void {
  if (subscribed) {
    return;
  }

  subscribed = true;
  on('ngxos:content-swapped', () => {
    scanSections();
  });
}

// The inactive view is hidden, not unmounted — the professional tree is
// static HTML that only gets `hidden` set on it during a transition — so a
// naive query finds both views' sections at once. That would make `ls` list
// every section twice and let `j`/`k` walk into an invisible tree.
function isVisible(el: HTMLElement): boolean {
  if (typeof el.checkVisibility === 'function') {
    return el.checkVisibility();
  }

  // Pre-`checkVisibility` fallback: a `display: none` ancestor (which is what
  // `hidden` applies) leaves no offset parent.
  return el.offsetParent !== null;
}

export function scanSections(): SectionRecord[] {
  ensureSubscribed();

  const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-ngx-section]')).filter(
    isVisible
  );

  cache = nodes.map((el) => {
    const id = el.getAttribute('data-ngx-section') ?? '';
    const label = el.getAttribute('data-ngx-label') || id;
    const routeEl = el.closest<HTMLElement>('[data-ngx-route]');
    const route = normalizeRoutePath(routeEl?.getAttribute('data-ngx-route') ?? '/');
    const focusable = el.getAttribute('data-ngx-focusable') !== 'false';

    return { id, label, route, el, focusable };
  });

  return cache;
}

export function getSections(): SectionRecord[] {
  return cache;
}

/** Both views render the same section ids, so a section that was focused
 *  before a transition can be re-found in the new view by id. */
export function scrollToSection(record: SectionRecord): void {
  record.el.scrollIntoView({
    behavior: ngx.reducedMotion ? 'auto' : 'smooth',
    block: 'start',
  });
}

// --- Focus helpers (normal-mode j/k/gg/G/Enter navigation) ---------------

export function focusSectionById(id: string): void {
  const sections = getSections();
  const target = sections.find((section) => section.id === id);

  if (!target) {
    return;
  }

  sections.find((section) => section.id === ngx.focusedSectionId)?.el.removeAttribute('data-ngx-focused');

  target.el.setAttribute('data-ngx-focused', 'true');
  ngx.focusedSectionId = target.id;
  scrollToSection(target);
}

export function clearSectionFocus(): void {
  getSections()
    .find((section) => section.id === ngx.focusedSectionId)
    ?.el.removeAttribute('data-ngx-focused');
  ngx.focusedSectionId = null;
}

/** direction: 1 = next (j), -1 = previous (k). Document order, no wrap. */
export function focusAdjacentSection(direction: 1 | -1): void {
  const focusable = getSections().filter((section) => section.focusable);

  if (focusable.length === 0) {
    return;
  }

  const currentIndex = focusable.findIndex((section) => section.id === ngx.focusedSectionId);

  if (currentIndex === -1) {
    focusSectionById(focusable[direction === 1 ? 0 : focusable.length - 1].id);
    return;
  }

  const nextIndex = currentIndex + direction;

  if (nextIndex < 0 || nextIndex >= focusable.length) {
    return;
  }

  focusSectionById(focusable[nextIndex].id);
}

export function focusFirstSection(): void {
  const focusable = getSections().filter((section) => section.focusable);

  if (focusable.length > 0) {
    focusSectionById(focusable[0].id);
  }
}

export function focusLastSection(): void {
  const focusable = getSections().filter((section) => section.focusable);

  if (focusable.length > 0) {
    focusSectionById(focusable[focusable.length - 1].id);
  }
}

/** Enter: move real DOM focus to the first interactive element inside the
 *  focused section. Returns whether it found something. */
export function activateFocusedSection(): boolean {
  const current = getSections().find((section) => section.id === ngx.focusedSectionId);
  const target = current?.el.querySelector<HTMLElement>('a[href], button');

  if (!target) {
    return false;
  }

  target.focus();
  return true;
}
