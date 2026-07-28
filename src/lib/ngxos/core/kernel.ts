// Boot and terminal lifecycle.
//
// Adapted from nourgaser2.0's kernel: the power-on/off cycle, theme
// application and `?ngxos=on` URL param are gone. What remains is the
// ignition path (Ctrl+` and a delegated click on `[data-ngx-command]`),
// open/close, and geometry persistence.
import { ngx } from './store.svelte';
import { emit } from './events';
import { getItem, setItem } from './persist';
import { prefersReducedMotion, subscribeReducedMotion } from '../effects/motion';

let booted = false;

const GEOMETRY_KEY = 'ngx.terminal.geometry';

/** Writes the window's position/size to storage. Exported so a drag or
 *  resize gesture can flush synchronously when it ends. */
export function persistTerminalGeometry(): void {
  setItem(
    GEOMETRY_KEY,
    JSON.stringify({
      x: ngx.terminal.x,
      y: ngx.terminal.y,
      width: ngx.terminal.width,
      height: ngx.terminal.height,
    })
  );
}

/** `command`, if given, runs once the window has mounted and the shell has
 *  restored its scrollback. */
export function openTerminal(command?: string): void {
  ngx.active = true;
  ngx.terminal.open = true;
  ngx.mode = 'terminal';

  if (command) {
    ngx.terminal.pendingCommand = command;
  }

  emit('ngxos:terminal-open');
}

export function closeTerminal(): void {
  if (!ngx.terminal.open) {
    return;
  }

  ngx.terminal.open = false;
  ngx.mode = 'normal';
  emit('ngxos:terminal-close');
}

export function toggleTerminal(): void {
  if (ngx.terminal.open) {
    closeTerminal();
  } else {
    openTerminal();
  }
}

/** Ctrl+Backquote — the VS Code-style terminal toggle. */
export function isTerminalToggleChord(event: KeyboardEvent): boolean {
  return (
    event.ctrlKey && event.code === 'Backquote' && !event.altKey && !event.metaKey && !event.shiftKey
  );
}

// Always-on ignition listener, installed once in `boot()`. `keybinds.ts`
// handles this chord too once `ngx.active` is set, so this one only has to
// cover the very first press.
function handleKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || !isTerminalToggleChord(event)) {
    return;
  }

  if (ngx.active) {
    return;
  }

  event.preventDefault();
  openTerminal();
}

// Delegated so the footer caret in either view works without either view
// importing the kernel: the professional footer is static HTML and the retro
// footer is a Svelte island, but both just carry the attribute.
function handleClick(event: MouseEvent): void {
  const target = event.target;

  if (!(target instanceof Element)) {
    return;
  }

  if (target.closest('[data-ngx-command="terminal"]')) {
    toggleTerminal();
  }
}

interface StoredGeometry {
  x: number | null;
  y: number | null;
  width: number | null;
  height: number | null;
}

const EMPTY_GEOMETRY: StoredGeometry = { x: null, y: null, width: null, height: null };

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readGeometry(): StoredGeometry {
  try {
    const raw = getItem(GEOMETRY_KEY);

    if (!raw) {
      return { ...EMPTY_GEOMETRY };
    }

    const parsed = JSON.parse(raw);

    return {
      x: numberOrNull(parsed.x),
      y: numberOrNull(parsed.y),
      width: numberOrNull(parsed.width),
      height: numberOrNull(parsed.height),
    };
  } catch {
    return { ...EMPTY_GEOMETRY };
  }
}

export function boot(): void {
  if (booted) {
    return;
  }

  booted = true;

  try {
    // Geometry is restored, but `open` deliberately is not: the site always
    // boots as the plain professional page, so a returning visitor is not
    // dropped back into a terminal they left open.
    const geometry = readGeometry();
    ngx.terminal.x = geometry.x;
    ngx.terminal.y = geometry.y;
    ngx.terminal.width = geometry.width;
    ngx.terminal.height = geometry.height;

    ngx.reducedMotion = prefersReducedMotion();
    subscribeReducedMotion((reduced) => {
      ngx.reducedMotion = reduced;
    });

    window.addEventListener('keydown', handleKeydown);
    window.addEventListener('click', handleClick);

    emit('ngxos:boot');
  } catch (error) {
    console.error('[ngxos] boot failed', error);
  }
}
