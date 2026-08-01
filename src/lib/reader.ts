// The long-form project reader, shared by both views.
//
// Same reasoning as `lightbox.ts`: plain DOM so the zero-hydration professional
// view and the Svelte retro view can both call it without either pulling in the
// other's runtime, and built on `<dialog>` + `showModal()` for free focus
// trapping, Escape, background inertness and a `::backdrop`.
//
// Where it differs is the source of its content. Project bodies are MDX, which
// the content layer marks `deferredRender` — there is no stored HTML, and
// `render()` hands back an Astro component that a Svelte island cannot use. The
// alternative would be shipping a markdown parser to the client purely so the
// retro view could catch up.
//
// It doesn't need to. Both views share one document, so Astro renders each body
// to real HTML exactly once, at build time, into `<template>` elements that sit
// outside both view subtrees (see components/ProjectBodies.astro). This module
// only clones from there. No parser, no duplicated copy, and the markdown is
// processed by the same pipeline that renders everything else.
import { isExternal } from './view';
import type { View } from './view';

interface OpenOptions {
  /** Collection entry id, matching a `[data-project-body]` template. */
  id: string;
  /** Heading for the dialog — each view passes its own wording. */
  title: string;
  /** Which palette to adopt. The dialog is appended to <body>, i.e. outside the
   *  retro view's subtree, so it cannot inherit the tokens and carries its own
   *  `data-view` instead. */
  view: View;
}

let dialog: HTMLDialogElement | null = null;

function close(): void {
  dialog?.close();
}

function build(): HTMLDialogElement {
  const el = document.createElement('dialog');
  el.className = 'reader';
  el.innerHTML = `
    <div class="reader-frame">
      <header class="reader-header">
        <h2 class="reader-title" data-rd-title></h2>
        <button type="button" class="reader-close" data-rd-close aria-label="Close">&times;</button>
      </header>
      <div class="reader-body" data-rd-body tabindex="-1"></div>
    </div>
  `;

  el.querySelector('[data-rd-close]')?.addEventListener('click', close);

  // Clicking the backdrop closes. The dialog fills the viewport, so "outside"
  // means the click landed on it rather than on the frame within it.
  el.addEventListener('click', (event) => {
    if (event.target === el) {
      close();
    }
  });

  // Emptied on close rather than left populated: the body can be long, and a
  // stale copy of the last project would otherwise stay in the DOM until the
  // next open.
  el.addEventListener('close', () => {
    el.querySelector('[data-rd-body]')?.replaceChildren();
  });

  document.body.append(el);
  return el;
}

export function openReader({ id, title, view }: OpenOptions): void {
  const template = document.querySelector<HTMLTemplateElement>(
    `template[data-project-body="${CSS.escape(id)}"]`
  );

  // No template means no long-form body for this project. Nothing to show, and
  // an empty dialog is worse than an unresponsive button.
  if (!template) {
    return;
  }

  dialog ??= build();
  dialog.dataset.view = view;

  const heading = dialog.querySelector<HTMLElement>('[data-rd-title]');
  const body = dialog.querySelector<HTMLElement>('[data-rd-body]');

  if (!heading || !body) {
    return;
  }

  heading.textContent = title;
  body.replaceChildren(template.content.cloneNode(true));

  // Markdown cannot express a link target, so external links arrive bare and
  // would navigate the reader away from the site — losing the dialog, the
  // scroll position and the view they were in. Retargeted here rather than in
  // the MDX so authors never have to think about it.
  body.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((link) => {
    if (isExternal(link.getAttribute('href') ?? '')) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  });

  // Reopening after scrolling down should not resume mid-article.
  body.scrollTop = 0;

  if (!dialog.open) {
    dialog.showModal();
  }

  // Focus the scrollable region rather than the close button, so Page Down and
  // the arrow keys drive the text immediately. `showModal` would otherwise put
  // focus on the first tabbable element, which is the close button.
  body.focus({ preventScroll: true });
}

/** Wires every `[data-reader-open]` inside `root`. The id and title travel on
 *  the trigger, so one handler serves every card. */
export function attachReaders(root: ParentNode, view: View): () => void {
  const triggers = Array.from(root.querySelectorAll<HTMLElement>('[data-reader-open]'));

  const onClick = (event: Event) => {
    const trigger = event.currentTarget as HTMLElement;
    const id = trigger.dataset.readerOpen;

    if (id) {
      openReader({ id, title: trigger.dataset.readerTitle ?? '', view });
    }
  };

  triggers.forEach((trigger) => trigger.addEventListener('click', onClick));

  return () => triggers.forEach((trigger) => trigger.removeEventListener('click', onClick));
}
