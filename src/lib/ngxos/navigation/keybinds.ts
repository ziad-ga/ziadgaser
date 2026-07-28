// The single window keydown dispatcher.
//
// Adapted from nourgaser2.0's version with hints mode (vimium-style link
// labels) removed. One behavioural change: everything except the Ctrl+`
// chord is gated on `ngx.active`. ngxos gated the same keys behind its
// "powered on" state; without an equivalent gate, `/`, `j` and `k` would be
// stolen from every visitor who never asked for a terminal.
import { ngx } from '../core/store.svelte';
import { openTerminal, closeTerminal, toggleTerminal, isTerminalToggleChord } from '../core/kernel';
import {
  focusAdjacentSection,
  focusFirstSection,
  focusLastSection,
  clearSectionFocus,
  activateFocusedSection,
} from './section-registry';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function isTerminalOpenShortcut(event: KeyboardEvent): boolean {
  return event.key === '/' || (event.shiftKey && (event.key === ' ' || event.code === 'Space'));
}

// Two-key `gg`: a pending `g` expires after ~500ms.
let pendingGTimeout: ReturnType<typeof setTimeout> | null = null;

function clearPendingG(): void {
  if (pendingGTimeout !== null) {
    clearTimeout(pendingGTimeout);
    pendingGTimeout = null;
  }
}

function handleNormalMode(event: KeyboardEvent): void {
  if (isTerminalOpenShortcut(event)) {
    clearPendingG();
    event.preventDefault();
    openTerminal();
    return;
  }

  if (event.key === 'Escape') {
    clearPendingG();

    if (ngx.terminal.open) {
      event.preventDefault();
      closeTerminal();
      return;
    }

    if (ngx.focusedSectionId) {
      event.preventDefault();
      clearSectionFocus();
    }

    return;
  }

  // nourgaser2.0 opened a dedicated help overlay here. There is no overlay
  // in this port, so `?` opens the terminal on the `help` command instead —
  // one place to learn what exists rather than two. Queued rather than
  // submitted directly so this module never has to import the shell (which
  // would drag it into the always-on chunk).
  if (event.key === '?') {
    clearPendingG();
    event.preventDefault();
    openTerminal('help');
    return;
  }

  if (event.key === 'G') {
    clearPendingG();
    event.preventDefault();
    focusLastSection();
    return;
  }

  if (event.key === 'g') {
    if (pendingGTimeout !== null) {
      clearPendingG();
      event.preventDefault();
      focusFirstSection();
    } else {
      pendingGTimeout = setTimeout(() => {
        pendingGTimeout = null;
      }, 500);
    }

    return;
  }

  if (event.key === 'j') {
    clearPendingG();
    event.preventDefault();
    focusAdjacentSection(1);
    return;
  }

  if (event.key === 'k') {
    clearPendingG();
    event.preventDefault();
    focusAdjacentSection(-1);
    return;
  }

  if (event.key === 'Enter') {
    clearPendingG();

    if (ngx.focusedSectionId && activateFocusedSection()) {
      event.preventDefault();
    }

    return;
  }

  clearPendingG();
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented) {
    return;
  }

  // Ctrl+Backquote works everywhere — including while focus sits inside the
  // terminal's own input — so it is handled before the modifier and
  // editable-target bails below.
  if (isTerminalToggleChord(event)) {
    event.preventDefault();
    toggleTerminal();
    return;
  }

  if (event.ctrlKey || event.altKey || event.metaKey) {
    return;
  }

  if (isEditableTarget(event.target)) {
    return;
  }

  if (!ngx.active) {
    return;
  }

  handleNormalMode(event);
}

let installed = false;

export function installKeybinds(): void {
  if (installed) {
    return;
  }

  installed = true;
  window.addEventListener('keydown', handleKeydown);
}

export function removeKeybinds(): void {
  if (!installed) {
    return;
  }

  installed = false;
  window.removeEventListener('keydown', handleKeydown);
}
