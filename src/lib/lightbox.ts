// A single media viewer shared by both views.
//
// Written as plain DOM code rather than a Svelte component for two reasons:
// the professional view is deliberately zero-hydration (its only other script
// is the carousel's progressive enhancement), and the retro view is Svelte —
// a framework-agnostic module is the one thing both can call without either
// pulling in the other's runtime.
//
// Built on `<dialog>` + `showModal()`, which gives focus trapping, Escape to
// close, inertness of the page behind, and a `::backdrop` for free. Hand-rolled
// modals get all four of those wrong.
import type { MediaRef } from './view';
import type { View } from './view';

interface OpenOptions {
  items: MediaRef[];
  index: number;
  /** Which palette the dialog should adopt. It is appended to <body>, i.e.
   *  outside the retro view's subtree, so it cannot inherit the tokens — it
   *  carries its own `data-view` instead. */
  view: View;
}

let dialog: HTMLDialogElement | null = null;
let items: MediaRef[] = [];
let index = 0;

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function currentVideo(): HTMLVideoElement | null {
  return dialog?.querySelector('video') ?? null;
}

/** Videos keep playing (and making noise) if the node is merely detached, so
 *  every exit path routes through here. */
function stopPlayback(): void {
  const video = currentVideo();

  if (video) {
    video.pause();
    // Releases the buffer too; a paused <video> still holds its download.
    video.removeAttribute('src');
    video.load();
  }
}

function render(): void {
  if (!dialog) {
    return;
  }

  const item = items[index];
  const stage = dialog.querySelector<HTMLElement>('[data-lb-stage]');
  const caption = dialog.querySelector<HTMLElement>('[data-lb-caption]');
  const counter = dialog.querySelector<HTMLElement>('[data-lb-counter]');
  const prev = dialog.querySelector<HTMLButtonElement>('[data-lb-prev]');
  const next = dialog.querySelector<HTMLButtonElement>('[data-lb-next]');

  if (!stage || !caption || !counter) {
    return;
  }

  stopPlayback();
  stage.replaceChildren();

  if (item.kind === 'video') {
    const video = document.createElement('video');
    video.src = item.src;
    if (item.poster) {
      video.poster = item.poster;
    }
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.className = 'lightbox-media';
    video.setAttribute('aria-label', item.alt);
    stage.append(video);
  } else {
    const image = document.createElement('img');
    image.src = item.src;
    if (item.srcset) {
      image.srcset = item.srcset;
      // The viewer is viewport-sized, so unlike the card and thumb slots this
      // genuinely wants the largest variant.
      image.sizes = '100vw';
    }
    image.width = item.width;
    image.height = item.height;
    image.alt = item.alt;
    image.decoding = 'async';
    image.className = 'lightbox-media';
    stage.append(image);
  }

  caption.textContent = item.alt;
  counter.textContent = `${index + 1} / ${items.length}`;

  // Hidden rather than disabled for a single item: arrows on something that
  // cannot move are noise. With 2+ they wrap, so they are always usable.
  const single = items.length < 2;
  if (prev) prev.hidden = single;
  if (next) next.hidden = single;
  counter.hidden = single;
}

function go(delta: number): void {
  if (items.length < 2) {
    return;
  }

  index = (index + delta + items.length) % items.length;
  render();
}

function close(): void {
  stopPlayback();
  dialog?.close();
}

function build(): HTMLDialogElement {
  const el = document.createElement('dialog');
  el.className = 'lightbox';
  el.innerHTML = `
    <div class="lightbox-frame">
      <button type="button" class="lightbox-close" data-lb-close aria-label="Close">&times;</button>
      <button type="button" class="lightbox-nav lightbox-nav--prev" data-lb-prev aria-label="Previous">&#8249;</button>
      <div class="lightbox-stage" data-lb-stage></div>
      <button type="button" class="lightbox-nav lightbox-nav--next" data-lb-next aria-label="Next">&#8250;</button>
      <p class="lightbox-caption" data-lb-caption></p>
      <p class="lightbox-counter" data-lb-counter aria-live="polite"></p>
    </div>
  `;

  el.querySelector('[data-lb-close]')?.addEventListener('click', close);
  el.querySelector('[data-lb-prev]')?.addEventListener('click', () => go(-1));
  el.querySelector('[data-lb-next]')?.addEventListener('click', () => go(1));

  // Clicking the backdrop closes. The dialog element itself fills the
  // viewport, so "outside" means the click landed on it rather than on the
  // frame inside it.
  el.addEventListener('click', (event) => {
    if (event.target === el) {
      close();
    }
  });

  el.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(1);
    }
    // Escape is handled by <dialog> itself; `close` fires either way.
  });

  // `close` covers Escape and the backdrop-click path as well as the button.
  el.addEventListener('close', stopPlayback);

  // Horizontal swipe to navigate. Threshold is generous so a vertical scroll
  // gesture or a sloppy tap doesn't count.
  let startX: number | null = null;
  el.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    startX = event.clientX;
  });
  el.addEventListener('pointerup', (event) => {
    if (startX === null) return;
    const dx = event.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 60) {
      go(dx > 0 ? -1 : 1);
    }
  });

  document.body.append(el);
  return el;
}

export function openLightbox({ items: media, index: start, view }: OpenOptions): void {
  if (media.length === 0) {
    return;
  }

  dialog ??= build();
  dialog.dataset.view = view;
  dialog.classList.toggle('lightbox--instant', prefersReducedMotion());

  items = media;
  index = Math.min(Math.max(start, 0), media.length - 1);
  render();

  if (!dialog.open) {
    dialog.showModal();
  }
}

/** Wires every `[data-lightbox-item]` inside `root` to open the viewer.
 *  The index comes from the attribute, so the strip can show a subset (the
 *  first three) while the viewer still receives the whole list. */
export function attachLightbox(root: ParentNode, media: MediaRef[], view: View): () => void {
  const triggers = Array.from(root.querySelectorAll<HTMLElement>('[data-lightbox-item]'));

  const onClick = (event: Event) => {
    const trigger = (event.currentTarget as HTMLElement).dataset.lightboxItem;
    openLightbox({ items: media, index: Number(trigger ?? 0), view });
  };

  triggers.forEach((trigger) => trigger.addEventListener('click', onClick));

  return () => triggers.forEach((trigger) => trigger.removeEventListener('click', onClick));
}
