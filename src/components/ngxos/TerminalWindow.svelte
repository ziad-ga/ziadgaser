<script lang="ts">
  // Ported from nourgaser2.0's TerminalWindow. Changes:
  //   - the hamburger menu is gone (it existed to switch that project's theme
  //     catalog, which isn't part of this port), so the header is brand /
  //     breadcrumb / close;
  //   - the window is usable on touch and narrow screens instead of
  //     `display: none` below 768px — here the terminal is the ONLY route to
  //     the retro view, so hiding it would lock mobile visitors out of it. It
  //     becomes a bottom sheet, and drag/resize are suppressed there.
  import { tick, onMount } from 'svelte';
  import { ngx } from '../../lib/ngxos/core/store.svelte';
  import { closeTerminal, persistTerminalGeometry } from '../../lib/ngxos/core/kernel';
  import {
    initShell,
    shellState,
    submitLine,
    historyPrev,
    historyNext,
    cwdDisplay,
    promptLabel,
    tabComplete,
    resetCompletion,
    moveCompletionSelection,
  } from '../../lib/ngxos/core/shell.svelte';
  import TerminalLine from './TerminalLine.svelte';

  let inputEl: HTMLInputElement | undefined;
  let bodyEl: HTMLDivElement | undefined;
  let terminalEl: HTMLDivElement | undefined;
  let value = $state('');

  /** Below this the window is a docked sheet, and free positioning is off. */
  let docked = $state(false);

  // Header menu. nourgaser2.0's version also carried its theme catalog and a
  // power-off row; neither exists in this port, so Help is the only item —
  // it's here so someone who opens the terminal without knowing any commands
  // has something to click rather than a blank prompt.
  let menuOpen = $state(false);
  let menuButtonEl: HTMLButtonElement | undefined;
  let menuFirstItemEl: HTMLButtonElement | undefined;

  // Keydowns that don't change the input value (or are the shift half of
  // Shift+Tab) shouldn't reset an in-progress Tab-completion cycle.
  const NON_RESETTING_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock']);

  const MIN_WIDTH = 360;
  const MIN_HEIGHT = 240;

  function clamp(input: number, min: number, max: number): number {
    return Math.min(Math.max(input, min), Math.max(min, max));
  }

  // Custom left/top/width/height override the default top-right CSS placement
  // once the user has dragged or resized. Plain functions rather than
  // `$derived` since they're read directly in the template on every render.
  function positionStyle(): string {
    if (docked || ngx.terminal.x === null || ngx.terminal.y === null) {
      return '';
    }

    return `left: ${ngx.terminal.x}px; top: ${ngx.terminal.y}px; right: auto;`;
  }

  function sizeStyle(): string {
    if (docked) {
      return '';
    }

    let style = '';

    if (ngx.terminal.width !== null) {
      style += `width: ${ngx.terminal.width}px; `;
    }

    if (ngx.terminal.height !== null) {
      style += `height: ${ngx.terminal.height}px;`;
    }

    return style;
  }

  // Run during instantiation rather than in `onMount` so the restored
  // scrollback is present for the first paint instead of appearing a frame
  // later. Idempotent, so re-opening the terminal doesn't wipe the session.
  initShell();

  onMount(() => {
    // Anything queued by whatever opened the terminal (the `?` keybind) runs
    // now that the shell is live.
    const queued = ngx.terminal.pendingCommand;

    if (queued) {
      ngx.terminal.pendingCommand = null;
      void submitLine(queued);
    }

    const dockQuery = window.matchMedia('(max-width: 768px), (pointer: coarse)');
    const syncDocked = () => {
      docked = dockQuery.matches;
    };

    syncDocked();
    dockQuery.addEventListener('change', syncDocked);

    // Stored geometry may be stale relative to the current viewport (the
    // window was resized since the last visit), so clamp once on mount and a
    // restored window is never off-screen.
    if (terminalEl && !docked) {
      const rect = terminalEl.getBoundingClientRect();

      if (ngx.terminal.x !== null) {
        ngx.terminal.x = clamp(ngx.terminal.x, 0, Math.max(0, window.innerWidth - rect.width));
      }

      if (ngx.terminal.y !== null) {
        ngx.terminal.y = clamp(ngx.terminal.y, 0, Math.max(0, window.innerHeight - rect.height));
      }
    }

    return () => dockQuery.removeEventListener('change', syncDocked);
  });

  // --- Drag (title bar) -------------------------------------------------
  // Pointer capture on the header itself means drag tracking needs no
  // window-level listeners: once captured, the header keeps receiving
  // pointermove/up for that pointer even outside its bounds.
  let dragOffset: { dx: number; dy: number } | null = null;

  function handleHeaderPointerDown(event: PointerEvent): void {
    if (docked || event.button !== 0 || !terminalEl) {
      return;
    }

    if (event.target instanceof Element && event.target.closest('button')) {
      return;
    }

    const rect = terminalEl.getBoundingClientRect();
    dragOffset = { dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    document.body.style.userSelect = 'none';
  }

  function handleHeaderPointerMove(event: PointerEvent): void {
    if (!dragOffset || !terminalEl) {
      return;
    }

    event.preventDefault();

    const rect = terminalEl.getBoundingClientRect();

    ngx.terminal.x = clamp(
      event.clientX - dragOffset.dx,
      0,
      Math.max(0, window.innerWidth - rect.width)
    );
    ngx.terminal.y = clamp(
      event.clientY - dragOffset.dy,
      0,
      Math.max(0, window.innerHeight - rect.height)
    );
  }

  function handleHeaderPointerUp(): void {
    if (!dragOffset) {
      return;
    }

    dragOffset = null;
    document.body.style.userSelect = '';
    persistTerminalGeometry();
  }

  // --- Resize (bottom-right handle) -------------------------------------
  let resizeStart: {
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
  } | null = null;

  function handleResizePointerDown(event: PointerEvent): void {
    if (docked || event.button !== 0 || !terminalEl) {
      return;
    }

    const rect = terminalEl.getBoundingClientRect();
    resizeStart = {
      startX: event.clientX,
      startY: event.clientY,
      startWidth: rect.width,
      startHeight: rect.height,
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    document.body.style.userSelect = 'none';
    event.stopPropagation();
  }

  function handleResizePointerMove(event: PointerEvent): void {
    if (!resizeStart || !terminalEl) {
      return;
    }

    event.preventDefault();

    const rect = terminalEl.getBoundingClientRect();

    ngx.terminal.width = clamp(
      resizeStart.startWidth + (event.clientX - resizeStart.startX),
      MIN_WIDTH,
      Math.max(MIN_WIDTH, window.innerWidth - rect.left)
    );
    ngx.terminal.height = clamp(
      resizeStart.startHeight + (event.clientY - resizeStart.startY),
      MIN_HEIGHT,
      Math.max(MIN_HEIGHT, window.innerHeight - rect.top)
    );
  }

  function handleResizePointerUp(): void {
    if (!resizeStart) {
      return;
    }

    resizeStart = null;
    document.body.style.userSelect = '';
    persistTerminalGeometry();
  }

  // Pins scroll to the absolute bottom — needed on every scrollback append, on
  // open, and on prompt focus/keydown, or the input row can sit just past the
  // visible edge.
  function scrollToBottom(): void {
    if (bodyEl) {
      bodyEl.scrollTop = bodyEl.scrollHeight;
    }
  }

  // Autofocus the input whenever the terminal opens.
  $effect(() => {
    if (ngx.terminal.open) {
      tick().then(() => {
        inputEl?.focus();
        scrollToBottom();
      });
    }
  });

  // Auto-scroll whenever scrollback grows, program mode toggles, or the
  // completion row appears/changes (its height shifts the prompt row without
  // touching `lines`, so it needs its own tracked dependency).
  $effect(() => {
    void shellState.lines.length;
    void shellState.programPrompt;
    void shellState.completion;

    tick().then(scrollToBottom);
  });

  // Readline-style word motion (whitespace-delimited — plenty for a shell
  // input). Shared by Alt+Backspace and Alt+Left/Right.
  function wordBoundaryBefore(text: string, caret: number): number {
    let i = caret;
    while (i > 0 && /\s/.test(text[i - 1])) i--;
    while (i > 0 && !/\s/.test(text[i - 1])) i--;
    return i;
  }

  function wordBoundaryAfter(text: string, caret: number): number {
    let i = caret;
    while (i < text.length && /\s/.test(text[i])) i++;
    while (i < text.length && !/\s/.test(text[i])) i++;
    return i;
  }

  function moveCaretByWord(direction: -1 | 1): void {
    if (!inputEl) return;
    const caret = inputEl.selectionStart ?? value.length;
    const target =
      direction === -1 ? wordBoundaryBefore(value, caret) : wordBoundaryAfter(value, caret);
    inputEl.setSelectionRange(target, target);
  }

  function deleteWordBeforeCaret(): void {
    if (!inputEl) return;
    const caret = inputEl.selectionStart ?? value.length;
    const start = wordBoundaryBefore(value, caret);
    value = value.slice(0, start) + value.slice(caret);
    // `value` only reaches the DOM after Svelte re-renders.
    tick().then(() => inputEl?.setSelectionRange(start, start));
  }

  function handleInputKeydownInner(event: KeyboardEvent): void {
    if (event.key === 'Tab') {
      // Tab must never move focus off the input, whether or not there's
      // anything to complete.
      event.preventDefault();
      value = tabComplete(value, event.shiftKey ? -1 : 1);
      return;
    }

    // Alt-word-motion. Handled first: Alt+Left/Right must always be prevented
    // (browsers treat them as history back/forward, which would navigate away
    // mid-typing) regardless of menu state.
    if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      resetCompletion();
      moveCaretByWord(event.key === 'ArrowLeft' ? -1 : 1);
      return;
    }

    if (event.altKey && event.key === 'Backspace') {
      event.preventDefault();
      resetCompletion();
      deleteWordBeforeCaret();
      return;
    }

    // While the completion menu is open, arrow keys belong to it (menu-select
    // navigation) rather than caret move / command history.
    if (shellState.completion) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        value = moveCompletionSelection(-1) ?? value;
        return;
      }

      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        value = moveCompletionSelection(1) ?? value;
        return;
      }

      if (event.key === 'Enter') {
        // The highlighted candidate is already in `value` (every selection
        // change rewrites it) — Enter confirms the menu rather than submitting.
        event.preventDefault();
        resetCompletion();
        return;
      }

      if (event.key === 'Escape') {
        // Closes the menu only, leaving the input as-is.
        event.preventDefault();
        resetCompletion();
        return;
      }
    }

    if (!NON_RESETTING_KEYS.has(event.key)) {
      resetCompletion();
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      const previous = historyPrev();
      if (previous !== undefined) {
        value = previous;
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = historyNext();
      if (next !== undefined) {
        value = next;
      }
      return;
    }

    if (event.key === 'Escape') {
      // An open menu is the innermost thing Escape should dismiss — closing
      // the whole terminal out from under it would be a surprise.
      if (menuOpen) {
        event.preventDefault();
        closeMenu();
        return;
      }

      closeTerminal();
    }
  }

  // Wraps the real handler so every keydown — whichever branch ran — re-pins
  // scroll to the bottom afterward, once Svelte has flushed any DOM change.
  function handleInputKeydown(event: KeyboardEvent): void {
    handleInputKeydownInner(event);
    tick().then(scrollToBottom);
  }

  function handleSubmit(event: SubmitEvent): void {
    event.preventDefault();
    const raw = value;
    value = '';
    void submitLine(raw);
  }

  // --- Header menu ------------------------------------------------------
  function closeMenu(options: { restoreFocus?: boolean } = {}): void {
    if (!menuOpen) {
      return;
    }

    menuOpen = false;

    if (options.restoreFocus) {
      menuButtonEl?.focus();
    }
  }

  function toggleMenu(event: MouseEvent): void {
    // Stops the window-level click handler from immediately pulling focus
    // back to the prompt, which would fight the menu's own focus move.
    event.stopPropagation();
    menuOpen = !menuOpen;
  }

  function runHelp(): void {
    closeMenu();
    inputEl?.focus();
    void submitLine('help');
  }

  // Moving focus into the menu on open is what makes a `role="menu"` usable
  // from the keyboard at all — without it, Tab would walk into the terminal
  // body instead.
  $effect(() => {
    if (menuOpen) {
      void tick().then(() => menuFirstItemEl?.focus());
    }
  });

  // Dismiss on any pointer press outside the menu and its toggle. A
  // `position: fixed` backdrop element (nourgaser2.0's approach) would also
  // work, but it has to be reasoned about against the window's `overflow`
  // and z-index; a document listener has neither concern.
  $effect(() => {
    if (!menuOpen) {
      return;
    }

    function handleDocumentPointerDown(event: PointerEvent): void {
      if (
        event.target instanceof Element &&
        event.target.closest('[data-ngx-menu], [data-ngx-menu-toggle]')
      ) {
        return;
      }

      closeMenu();
    }

    document.addEventListener('pointerdown', handleDocumentPointerDown);

    return () => document.removeEventListener('pointerdown', handleDocumentPointerDown);
  });

  // Click-anywhere-focuses-input. Uses `click` (fires after mouseup, once any
  // selection has settled) rather than `mousedown`, so checking
  // `getSelection()` is enough to skip focusing when the click was a
  // text-selection drag.
  function handleWindowClick(event: MouseEvent): void {
    if (event.target instanceof Element && event.target.closest('button, a, input')) {
      return;
    }

    if (window.getSelection()?.toString()) {
      return;
    }

    inputEl?.focus();
  }
</script>

{#if ngx.terminal.open}
  <div
    class="ngx-terminal"
    class:ngx-terminal--docked={docked}
    style={`${positionStyle()} ${sizeStyle()}`}
    data-ngx-ui
    bind:this={terminalEl}
    onclick={handleWindowClick}
    role="presentation"
  >
    <div
      class="ngx-terminal-header"
      onpointerdown={handleHeaderPointerDown}
      onpointermove={handleHeaderPointerMove}
      onpointerup={handleHeaderPointerUp}
      onpointercancel={handleHeaderPointerUp}
    >
      <span class="ngx-terminal-brand">
        <svg viewBox="0 0 20 20" aria-hidden="true" class="ngx-terminal-brand-icon">
          <rect x="1.5" y="3.5" width="17" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.5" />
          <path d="M5 8l2.5 2.5L5 13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M10.5 13h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
        <span>sh</span>
      </span>
      <span class="ngx-terminal-breadcrumb">guest@ziadgaser:{cwdDisplay()}</span>

      <span class="ngx-terminal-actions">
        <button
          type="button"
          class="ngx-terminal-icon-button"
          aria-label="Terminal menu"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          data-ngx-menu-toggle
          bind:this={menuButtonEl}
          onclick={toggleMenu}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path
              d="M3 5h14M3 10h14M3 15h14"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
        </button>

        <button
          type="button"
          class="ngx-terminal-icon-button ngx-terminal-close"
          aria-label="Close terminal"
          onclick={(event) => {
            event.stopPropagation();
            closeTerminal();
          }}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path
              d="M5 12l5-5 5 5"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              fill="none"
            />
          </svg>
          <span class="ngx-terminal-esc-hint">esc</span>
        </button>
      </span>
    </div>

    {#if menuOpen}
      <!-- `pointerdown` on the header starts a window drag, so the menu stops
           it — otherwise reaching for Help would drag the terminal. -->
      <div
        class="ngx-terminal-menu"
        role="menu"
        data-ngx-menu
        onpointerdown={(event) => event.stopPropagation()}
        onkeydown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            closeMenu({ restoreFocus: true });
          }
        }}
      >
        <button
          type="button"
          class="ngx-terminal-menu-row"
          role="menuitem"
          bind:this={menuFirstItemEl}
          onclick={runHelp}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true" class="ngx-terminal-menu-icon">
            <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" stroke-width="1.5" />
            <path
              d="M7.9 7.7a2.1 2.1 0 1 1 3 1.9c-.6.35-.9.8-.9 1.4v.4"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
            <circle cx="10" cy="14.1" r="0.9" fill="currentColor" />
          </svg>
          <span>Help</span>
          <span class="ngx-terminal-menu-hint">list commands</span>
        </button>
      </div>
    {/if}

    <div class="ngx-terminal-body" bind:this={bodyEl}>
      {#each shellState.lines as line, index (index)}
        <TerminalLine {line} />
      {/each}

      <form class="ngx-terminal-prompt" onsubmit={handleSubmit}>
        <span class="ngx-terminal-prompt-label">{promptLabel()}</span>
        <input
          type="text"
          class="ngx-terminal-input"
          bind:this={inputEl}
          bind:value
          onkeydown={handleInputKeydown}
          onfocus={scrollToBottom}
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          aria-label="terminal input"
        />
      </form>

      {#if shellState.completion}
        <div class="ngx-terminal-completions">
          {#each shellState.completion.candidates as candidate, index (candidate)}
            <span class:ngx-terminal-completions-selected={index === shellState.completion.selected}>
              {candidate}
            </span>
          {/each}
        </div>
      {/if}
    </div>

    {#if !docked}
      <div
        class="ngx-terminal-resize-handle"
        onpointerdown={handleResizePointerDown}
        onpointermove={handleResizePointerMove}
        onpointerup={handleResizePointerUp}
        onpointercancel={handleResizePointerUp}
        aria-label="Resize terminal"
        role="presentation"
      ></div>
    {/if}
  </div>
{/if}

<style>
  .ngx-terminal {
    position: fixed;
    top: 96px;
    right: 16px;
    width: var(--term-width);
    max-width: calc(100vw - 32px);
    height: var(--term-height);
    max-height: calc(100vh - 112px);
    z-index: var(--z-terminal);
    display: flex;
    flex-direction: column;
    background: var(--term-bg);
    border: 1px solid var(--term-border);
    border-radius: var(--term-radius-md);
    box-shadow: var(--term-shadow);
    font-family: var(--term-font);
    color: var(--term-text);
    /* Kept `hidden` (nourgaser2.0 had to use `visible` here, then reapply the
       corner radius on the header and body, so its dropdown wasn't clipped).
       The menu below is positioned inside the window's own bounds, so the
       rounded frame can just clip normally. */
    overflow: hidden;
  }

  /* Docked sheet for narrow/touch viewports. nourgaser2.0 hid the terminal
     entirely here; on this site that would make the retro view unreachable
     on a phone. */
  .ngx-terminal--docked {
    top: auto;
    right: 0;
    left: 0;
    bottom: 0;
    width: 100%;
    max-width: none;
    height: min(70vh, 480px);
    max-height: 70vh;
    border-radius: var(--term-radius-md) var(--term-radius-md) 0 0;
    border-left: none;
    border-right: none;
    border-bottom: none;
  }

  .ngx-terminal-header {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--term-space-3);
    height: var(--term-header-height);
    min-height: var(--term-header-height);
    padding: 0 var(--term-space-4);
    background: var(--term-bg-header);
    /* Structural separator that reads regardless of how close the header and
       body backgrounds sit. */
    border-bottom: 1px solid var(--term-border);
    cursor: grab;
    touch-action: none;
  }

  .ngx-terminal--docked .ngx-terminal-header {
    cursor: default;
  }

  .ngx-terminal-brand {
    display: flex;
    align-items: center;
    gap: var(--term-space-2);
    flex-shrink: 0;
    font-weight: 700;
    color: var(--term-text-accent);
  }

  .ngx-terminal-brand-icon {
    width: 18px;
    height: 18px;
    display: block;
  }

  .ngx-terminal-breadcrumb {
    flex: 1;
    text-align: center;
    color: var(--term-text-dim);
    font-size: var(--term-text-sm);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ngx-terminal-actions {
    display: flex;
    align-items: center;
    gap: var(--term-space-3);
    flex-shrink: 0;
  }

  .ngx-terminal-icon-button {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 4px;
    border-radius: var(--term-radius-sm);
    color: var(--term-text-accent);
    line-height: 1;
    cursor: pointer;
    transition: background-color 120ms ease;
  }

  .ngx-terminal-icon-button:hover,
  .ngx-terminal-icon-button:focus-visible {
    background: color-mix(in srgb, var(--term-text-accent) 15%, transparent);
  }

  .ngx-terminal-icon-button svg {
    width: 18px;
    height: 18px;
  }

  /* The close button stacks its `esc` hint under the chevron. */
  .ngx-terminal-close {
    flex-direction: column;
    gap: 1px;
  }

  .ngx-terminal-esc-hint {
    font-size: 9px;
    color: var(--term-text-dim);
  }

  /* Anchored just under the header, inside the window — see the `overflow`
     note on `.ngx-terminal`. */
  .ngx-terminal-menu {
    position: absolute;
    top: calc(var(--term-header-height) + var(--term-space-2));
    right: var(--term-space-3);
    z-index: 1;
    display: flex;
    flex-direction: column;
    min-width: 200px;
    padding: var(--term-space-1);
    background: var(--term-bg-header);
    border: 1px solid var(--term-border);
    border-radius: var(--term-radius-md);
    box-shadow: var(--term-shadow);
  }

  .ngx-terminal-menu-row {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--term-space-2);
    width: 100%;
    padding: var(--term-space-2);
    border-radius: var(--term-radius-sm);
    color: var(--term-text);
    font-family: inherit;
    font-size: var(--term-text-sm);
    cursor: pointer;
  }

  .ngx-terminal-menu-row:hover,
  .ngx-terminal-menu-row:focus-visible {
    background: var(--term-bg-button);
    color: var(--term-text-accent);
  }

  .ngx-terminal-menu-icon {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    color: var(--term-text-accent);
  }

  /* Says what the row does, so the menu answers the question rather than
     just offering another word to guess at. */
  .ngx-terminal-menu-hint {
    margin-left: auto;
    color: var(--term-text-dim);
    font-size: var(--term-text-xs);
  }

  .ngx-terminal-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: var(--term-space-3) var(--term-space-4);
    font-size: var(--term-text-sm);
    scrollbar-width: thin;
    scrollbar-color: var(--term-text-dim) transparent;
  }

  .ngx-terminal-body::-webkit-scrollbar {
    width: 6px;
  }

  .ngx-terminal-body::-webkit-scrollbar-track {
    background: transparent;
  }

  .ngx-terminal-body::-webkit-scrollbar-thumb {
    background: var(--term-text-dim);
    border-radius: 3px;
  }

  .ngx-terminal-body::-webkit-scrollbar-thumb:hover {
    background: var(--term-text-accent);
  }

  .ngx-terminal-resize-handle {
    position: absolute;
    right: 2px;
    bottom: 2px;
    width: 14px;
    height: 14px;
    cursor: nwse-resize;
    touch-action: none;
    background: linear-gradient(
      135deg,
      transparent 0 40%,
      var(--term-text-dim) 40% 46%,
      transparent 46% 60%,
      var(--term-text-dim) 60% 66%,
      transparent 66%
    );
  }

  .ngx-terminal-completions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--term-space-2);
    padding: 2px 0;
    font-size: var(--term-text-sm);
  }

  .ngx-terminal-completions span {
    color: var(--term-text-dim);
    padding: 0 4px;
    border-radius: var(--term-radius-sm);
  }

  /* zsh menu-select: the highlighted candidate reads as inverse video against
     the dimmed rest of the row. */
  .ngx-terminal-completions-selected {
    color: var(--term-bg);
    background: var(--term-text-accent);
  }

  .ngx-terminal-prompt {
    display: flex;
    align-items: center;
    gap: var(--term-space-2);
    padding: 2px 0;
  }

  .ngx-terminal-prompt-label {
    color: var(--term-text-accent);
    white-space: nowrap;
    flex-shrink: 0;
  }

  .ngx-terminal-input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    outline: none;
    color: var(--term-text);
    font-family: inherit;
    font-size: inherit;
    caret-color: var(--term-text-accent);
  }
</style>
