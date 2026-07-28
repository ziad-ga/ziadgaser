// Terminal session logic, UI-agnostic. Owns scrollback, command history and
// execution — TerminalWindow.svelte only renders `shellState` and forwards
// submitted lines here.
//
// Ported from nourgaser2.0 with two additions:
//   - `./name` resolution against the virtual file registry (see
//     `resolveExecutable` below), which is what makes `./ziadgaser.sh` work.
//   - filename candidates in Tab completion.
import { emit } from './events';
import { getCommand, listCommands } from './registry';
import type { CommandContext, TerminalIO, TermLine } from './registry';
import { getItem, setItem } from './persist';
import { getSections } from '../navigation/section-registry';
import { getFile, isExecutablePath, listFiles, normalizeFileName } from '../navigation/files';
import { normalizeRoutePath, displayPath } from '../navigation/routes';

// --- Session persistence -----------------------------------------------
// Scrollback goes to `sessionStorage` (not `persist.ts`, which is
// localStorage-backed) so it survives a reload within a tab but not a browser
// restart — like a real terminal session. Command history is the opposite:
// localStorage, zsh-style, surviving restarts.
const SCROLLBACK_KEY = 'ngx.scrollback';
const SCROLLBACK_LIMIT = 200;
const HISTORY_KEY = 'ngx.history';
const HISTORY_LIMIT = 100;

function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // sessionStorage unavailable (private mode, quota, disabled) — scrollback
    // just won't survive a reload; nothing else depends on it.
  }
}

function removeSession(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore, same as above
  }
}

function persistScrollback(): void {
  writeSession(SCROLLBACK_KEY, JSON.stringify(shellState.lines.slice(-SCROLLBACK_LIMIT)));
}

function loadScrollback(): TermLine[] {
  const raw = readSession(SCROLLBACK_KEY);

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TermLine[]) : [];
  } catch {
    return [];
  }
}

function persistHistory(): void {
  setItem(HISTORY_KEY, JSON.stringify(shellState.history.slice(-HISTORY_LIMIT)));
}

function loadHistory(): string[] {
  const raw = getItem(HISTORY_KEY);

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export const shellState = $state({
  lines: [] as TermLine[],
  cwd: '/',
  history: [] as string[],
  historyIndex: 0,
  // Prompt label shown while a command's `io.readLine` is pending, replacing
  // the normal prompt. `null` when not in program mode.
  programPrompt: null as string | null,
  // Candidate row shown under the prompt while a Tab-completion is ambiguous.
  // `selected` is the highlighted candidate's index (zsh menu-select style).
  completion: null as { candidates: string[]; selected: number } | null,
});

interface PendingRead {
  resolve(value: string): void;
  reject(reason: unknown): void;
}

let pendingRead: PendingRead | null = null;

let shellInitialised = false;

/** Restores the persisted session. Idempotent: the terminal window is
 *  unmounted whenever it's closed, so this runs on every open, and reloading
 *  scrollback each time would discard whatever the session had accumulated
 *  since the last save. */
export function initShell(): void {
  if (shellInitialised) {
    return;
  }

  shellInitialised = true;
  shellState.cwd = '/';
  shellState.lines = loadScrollback();
  shellState.history = loadHistory();
  shellState.historyIndex = shellState.history.length;
}

export function cwdDisplay(): string {
  return displayPath(shellState.cwd);
}

export function promptLabel(): string {
  return shellState.programPrompt ?? `[guest@ziadgaser ${cwdDisplay()}]$`;
}

function print(line: TermLine): void {
  shellState.lines.push(line);
  persistScrollback();
}

function clearScrollback(): void {
  shellState.lines = [];
  removeSession(SCROLLBACK_KEY);
}

function buildIO(): TerminalIO {
  return {
    print,
    clear: clearScrollback,
    readLine(opts) {
      return new Promise<string>((resolve, reject) => {
        pendingRead = { resolve, reject };
        shellState.programPrompt = opts?.prompt ?? '';

        opts?.signal?.addEventListener('abort', () => {
          if (pendingRead?.resolve === resolve) {
            pendingRead = null;
            shellState.programPrompt = null;
            reject(new DOMException('Aborted', 'AbortError'));
          }
        });
      });
    },
  };
}

function buildContext(): CommandContext {
  return {
    cwd: shellState.cwd,
    sections: getSections(),
    files: listFiles(shellState.cwd),
    emit,
    io: buildIO(),
  };
}

/** Exported so a command (or a transition) can write to the scrollback
 *  without going through `submitLine`. */
export function printLine(line: TermLine): void {
  print(line);
}

type Resolution =
  | { kind: 'command'; run: (args: string[], ctx: CommandContext) => Promise<unknown> }
  | { kind: 'not-found'; message: string };

// `./name` is the only form that runs a file, matching a real shell: a bare
// `name` falls through to the not-found branch, which then suggests `./name`
// — authentic, and a hint for anyone poking around who has just seen the
// filename in `ls`.
function resolveExecutable(token: string, args: string[]): Resolution | null {
  if (!isExecutablePath(token)) {
    return null;
  }

  const file = getFile(shellState.cwd, normalizeFileName(token));

  if (!file) {
    return { kind: 'not-found', message: `${token}: no such file or directory` };
  }

  if (!file.executable || !file.run) {
    return { kind: 'not-found', message: `${token}: permission denied` };
  }

  const run = file.run.bind(file);

  return { kind: 'command', run: (_args, ctx) => run(args, ctx) };
}

export async function submitLine(raw: string): Promise<void> {
  const trimmed = raw.trim();

  // A pending `readLine` (program mode) claims this input instead of it being
  // parsed as a new command.
  if (pendingRead) {
    const { resolve } = pendingRead;
    const echoPrompt = promptLabel();
    pendingRead = null;
    shellState.programPrompt = null;
    print({ kind: 'plain', text: `${echoPrompt} ${raw}` });
    resolve(trimmed);
    return;
  }

  print({ kind: 'accent', text: `${promptLabel()} ${raw}` });

  if (!trimmed) {
    return;
  }

  shellState.history.push(trimmed);
  shellState.historyIndex = shellState.history.length;
  persistHistory();

  const [name, ...args] = trimmed.split(/\s+/).filter(Boolean);
  const command = getCommand(name);

  if (command) {
    await execute((commandArgs, ctx) => command.run(commandArgs, ctx), args);
    return;
  }

  const executable = resolveExecutable(name, args);

  if (executable?.kind === 'command') {
    await execute(executable.run, args);
    return;
  }

  if (executable?.kind === 'not-found') {
    print({ kind: 'error', text: executable.message });
    return;
  }

  // Not a command and not a `./` path. If it names a file that IS here, say
  // so specifically rather than the generic miss.
  if (getFile(shellState.cwd, name)) {
    print({ kind: 'error', text: `command not found: ${name} — did you mean ./${name}?` });
    return;
  }

  print({ kind: 'error', text: `command not found: ${name} — try 'help'` });
}

async function execute(
  run: (args: string[], ctx: CommandContext) => Promise<unknown>,
  args: string[]
): Promise<void> {
  try {
    const result = (await run(args, buildContext())) as { lines?: TermLine[] } | void;

    if (result?.lines) {
      for (const line of result.lines) {
        print(line);
      }
    }
  } catch (error) {
    print({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
  }
}

export function historyPrev(): string | undefined {
  if (shellState.history.length === 0) {
    return undefined;
  }

  shellState.historyIndex = Math.max(0, shellState.historyIndex - 1);

  return shellState.history[shellState.historyIndex];
}

export function historyNext(): string | undefined {
  if (shellState.history.length === 0) {
    return undefined;
  }

  if (shellState.historyIndex >= shellState.history.length - 1) {
    shellState.historyIndex = shellState.history.length;
    return '';
  }

  shellState.historyIndex += 1;

  return shellState.history[shellState.historyIndex];
}

// --- Tab completion ---------------------------------------------------
// zsh menu-select-flavored state machine: an ambiguous Tab immediately enters
// "menu mode" — the first candidate is inserted and highlighted in
// `shellState.completion` (rendered as an inline row, dimmed except the
// selected one). Tab/Shift+Tab, and the arrow keys while the menu is active,
// advance/retreat the highlighted candidate in place, rewriting the current
// token each time. Any other key resets via `resetCompletion`.

interface CompletionCycle {
  candidates: string[];
  index: number;
  prefixTokens: string[];
}

let cycle: CompletionCycle | null = null;

export function resetCompletion(): void {
  cycle = null;
  shellState.completion = null;
}

function wrapIndex(i: number, length: number): number {
  return ((i % length) + length) % length;
}

// Splits the input on whitespace and reports which token (by index, 0 = the
// command name) is being completed — a trailing token if the line doesn't end
// in a space, otherwise a fresh empty one.
function currentToken(value: string): { tokens: string[]; index: number; partial: string } {
  const endsWithSpace = /\s$/.test(value);
  const tokens = value.split(/\s+/).filter((token) => token.length > 0);

  if (endsWithSpace || tokens.length === 0) {
    return { tokens, index: tokens.length, partial: '' };
  }

  return { tokens, index: tokens.length - 1, partial: tokens[tokens.length - 1] };
}

function candidatesFor(tokens: string[], index: number, partial: string): string[] {
  if (index === 0) {
    // A `./` prefix means the visitor is reaching for a file, not a command,
    // so offer executables in the cwd instead of the command list.
    if (partial.startsWith('./')) {
      const needle = normalizeFileName(partial).toLowerCase();

      return listFiles(shellState.cwd)
        .filter((file) => file.executable && file.name.toLowerCase().startsWith(needle))
        .map((file) => `./${file.name}`);
    }

    const names = new Set<string>();

    for (const command of listCommands()) {
      names.add(command.name);
      for (const alias of command.aliases ?? []) {
        names.add(alias);
      }
    }

    return Array.from(names)
      .filter((name) => name.startsWith(partial))
      .sort();
  }

  const command = getCommand(tokens[0] ?? '');

  if (!command?.complete) {
    return [];
  }

  return command.complete(index - 1, partial, buildContext());
}

function tokenValue(prefixTokens: string[], text: string, appendSpace: boolean): string {
  return [...prefixTokens, text].join(' ') + (appendSpace ? ' ' : '');
}

// Only for the unambiguous (single-candidate) case — clears any cycle state
// since there's nothing left to disambiguate.
function finishToken(prefixTokens: string[], text: string, appendSpace: boolean): string {
  resetCompletion();

  return tokenValue(prefixTokens, text, appendSpace);
}

// Shared by Tab/Shift+Tab and the arrow-key menu navigation.
function advanceCycle(direction: 1 | -1): string {
  const active = cycle;

  if (!active) {
    return '';
  }

  active.index = wrapIndex(active.index + direction, active.candidates.length);
  shellState.completion = { candidates: active.candidates, selected: active.index };

  return tokenValue(active.prefixTokens, active.candidates[active.index], true);
}

/** Called on Tab (`direction: 1`) / Shift+Tab (`-1`). Returns the new input
 *  value; the caller is responsible for `preventDefault`. */
export function tabComplete(value: string, direction: 1 | -1): string {
  if (cycle) {
    return advanceCycle(direction);
  }

  const { tokens, index, partial } = currentToken(value);
  const candidates = candidatesFor(tokens, index, partial);

  if (candidates.length === 0) {
    return value;
  }

  const prefixTokens = tokens.slice(0, index);

  if (candidates.length === 1) {
    return finishToken(prefixTokens, candidates[0], true);
  }

  // Ambiguous: enter menu-select immediately (first candidate inserted and
  // highlighted) rather than only listing.
  cycle = { candidates, index: 0, prefixTokens };
  shellState.completion = { candidates, selected: 0 };

  return tokenValue(prefixTokens, candidates[0], true);
}

/** Arrow-key navigation while the completion menu is active. The candidate
 *  row is one flex-wrapped line with no reliable column geometry, so Up/Down
 *  fall back to the same prev/next behaviour as Left/Right. Returns
 *  `undefined` when no menu is active, so the caller falls back to its
 *  default handling (caret move / command history). */
export function moveCompletionSelection(direction: 1 | -1): string | undefined {
  if (!cycle) {
    return undefined;
  }

  return advanceCycle(direction);
}

/** Kept so the route helpers stay used if sub-pages are added later. */
export function setCwd(path: string): void {
  shellState.cwd = normalizeRoutePath(path);
}
