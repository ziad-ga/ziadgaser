<script lang="ts">
  // Mounted `client:load` on every page. Deliberately tiny: it installs the
  // ignition keybind and the section registry, and nothing else, so the
  // professional view's only always-on JS stays a few hundred bytes.
  // TerminalWindow (the bulk of the terminal) is dynamically imported the
  // first time it's actually opened.
  import { onMount, type Component } from 'svelte';
  import { boot } from '../../lib/ngxos/core/kernel';
  import { ngx } from '../../lib/ngxos/core/store.svelte';
  import { scanSections } from '../../lib/ngxos/navigation/section-registry';
  import { installKeybinds } from '../../lib/ngxos/navigation/keybinds';
  import { registerBaseCommands } from '../../lib/ngxos/commands';
  import StatusHint from './StatusHint.svelte';

  let TerminalWindowComponent: Component | null = $state(null);

  async function ensureTerminalLoaded(): Promise<void> {
    if (TerminalWindowComponent) {
      return;
    }

    TerminalWindowComponent = (await import('./TerminalWindow.svelte')).default;
  }

  onMount(() => {
    // Note what is NOT here: the shell. `shell.svelte.ts` carries scrollback,
    // history and tab completion, and importing it from this always-on island
    // would pull all of that into the chunk every visitor downloads.
    // TerminalWindow calls `initShell()` itself, in the lazy chunk.
    scanSections();
    registerBaseCommands();
    installKeybinds();
    boot();
  });

  // Loads the terminal chunk the moment it's first opened. The `ngx.active`
  // dependency (rather than `terminal.open`) means the fetch starts on the
  // very first activation and the window is ready for subsequent toggles.
  $effect(() => {
    if (ngx.active) {
      void ensureTerminalLoaded();
    }
  });
</script>

{#if ngx.terminal.open && TerminalWindowComponent}
  <TerminalWindowComponent />
{/if}

<StatusHint />
