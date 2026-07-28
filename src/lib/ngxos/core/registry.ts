// Command registry.
//
// Ported from nourgaser2.0, minus the `swatch-row` and `neofetch` line kinds
// (that project's theme catalog and neofetch command are out of scope here).
import type { FileRecord } from '../navigation/files';
import type { SectionRecord } from '../navigation/section-registry';

export type TermLine =
  | { kind: 'plain' | 'accent' | 'error' | 'dim'; text: string }
  /** Preformatted block — banners, script sources, boot logs. */
  | { kind: 'ascii'; text: string }
  | { kind: 'kv'; key: string; value: string };

export interface CommandResult {
  lines: TermLine[];
}

export interface TerminalIO {
  print(line: TermLine): void;
  clear(): void;
  readLine(opts?: { prompt?: string; signal?: AbortSignal }): Promise<string>;
}

export interface CommandContext {
  cwd: string;
  sections: SectionRecord[];
  files: FileRecord[];
  emit(name: import('./events').NgxEventName, detail?: unknown): void;
  io: TerminalIO;
}

export interface CommandModule {
  name: string;
  aliases?: string[];
  description: string;
  usage?: string;
  run(args: string[], ctx: CommandContext): Promise<CommandResult | void>;
  /** Tab-completion candidates for the arg at `argIndex` (0-based, after the
   *  command name) given what's typed so far. Omit for no arg completion. */
  complete?(argIndex: number, partial: string, ctx: CommandContext): string[];
}

const commands = new Map<string, CommandModule>();

export function registerCommand(mod: CommandModule): void {
  commands.set(mod.name, mod);

  for (const alias of mod.aliases ?? []) {
    commands.set(alias, mod);
  }
}

export function getCommand(nameOrAlias: string): CommandModule | undefined {
  return commands.get(nameOrAlias);
}

export function listCommands(): CommandModule[] {
  return Array.from(new Set(commands.values()));
}
