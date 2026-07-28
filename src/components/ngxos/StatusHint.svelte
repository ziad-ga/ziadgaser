<script lang="ts">
  // A one-time nudge that the keyboard shortcuts exist, shown only after the
  // terminal has been opened at least once. Before that the terminal is meant
  // to be hidden, so advertising it would give the easter egg away.
  import { ngx } from '../../lib/ngxos/core/store.svelte';
  import { getItem, setItem } from '../../lib/ngxos/core/persist';

  // Defaults to dismissed so there's no flash-then-hide before the persisted
  // state can be read in the effect below.
  let dismissed = $state(true);

  $effect(() => {
    if (ngx.active) {
      dismissed = getItem('ngx.statushint') === 'dismissed';
    }
  });

  function dismiss(): void {
    dismissed = true;
    setItem('ngx.statushint', 'dismissed');
  }
</script>

{#if ngx.active && !dismissed && !ngx.terminal.open}
  <div class="ngx-status-hint" data-ngx-ui>
    <span>ctrl+` terminal &middot; ? keys</span>
    <button type="button" class="ngx-status-hint-close" aria-label="Dismiss hint" onclick={dismiss}>
      &times;
    </button>
  </div>
{/if}

<style>
  .ngx-status-hint {
    position: fixed;
    bottom: var(--term-space-4);
    right: var(--term-space-4);
    z-index: var(--z-terminal);
    display: flex;
    align-items: center;
    gap: var(--term-space-2);
    padding: var(--term-space-1) var(--term-space-3);
    background: var(--term-bg);
    border: 1px solid var(--term-border);
    border-radius: var(--term-radius-sm);
    font-family: var(--term-font);
    font-size: var(--term-text-xs);
    color: var(--term-text-dim);
  }

  .ngx-status-hint-close {
    all: unset;
    cursor: pointer;
    color: var(--term-text-dim);
    line-height: 1;
  }

  /* The vim-style keys it advertises need a physical keyboard. */
  @media (max-width: 768px), (pointer: coarse) {
    .ngx-status-hint {
      display: none;
    }
  }
</style>
