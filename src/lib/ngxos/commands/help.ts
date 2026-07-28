import type { CommandModule, TermLine } from '../core/registry';
import { listCommands } from '../core/registry';

export const helpCommand: CommandModule = {
  name: 'help',
  aliases: ['?'],
  description: 'list available commands',
  async run(_args, ctx) {
    const lines: TermLine[] = listCommands()
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((command) => ({
        kind: 'kv',
        key: command.usage ?? command.name,
        value: command.description,
      }));

    // ngxos's `help` listed commands only. Executables in the cwd are listed
    // too, because on this site the interesting thing to run is a file, and a
    // visitor who types `help` first should not have to also think to run
    // `ls` before finding it.
    const executables = ctx.files.filter((file) => file.executable);

    if (executables.length > 0) {
      lines.push({ kind: 'plain', text: '' });
      lines.push({ kind: 'dim', text: 'executables here:' });

      for (const file of executables) {
        lines.push({ kind: 'accent', text: `  ./${file.name}` });
      }
    }

    lines.push({ kind: 'plain', text: '' });
    lines.push({ kind: 'dim', text: 'j/k move · gg/G first/last · enter follow · esc close' });

    return { lines };
  },
};
