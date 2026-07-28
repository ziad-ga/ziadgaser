import type { CommandModule } from '../core/registry';
import { getFile, normalizeFileName } from '../navigation/files';

/** `sh script.sh` — the other honest way to run a file, without needing the
 *  execute bit or the `./` prefix. Aliased to `bash` because that is what
 *  people actually type. */
export const shCommand: CommandModule = {
  name: 'sh',
  aliases: ['bash'],
  description: 'run a script',
  usage: 'sh <file>',
  async run(args, ctx) {
    const target = args[0];

    if (!target) {
      return { lines: [{ kind: 'error', text: 'sh: missing operand' }] };
    }

    const file = getFile(ctx.cwd, normalizeFileName(target));

    if (!file) {
      return { lines: [{ kind: 'error', text: `sh: ${target}: no such file or directory` }] };
    }

    if (!file.run) {
      return { lines: [{ kind: 'error', text: `sh: ${target}: not a script` }] };
    }

    // Note this ignores `executable` — an interpreter invoked explicitly does
    // not need the execute bit, same as a real shell.
    return file.run(args.slice(1), ctx);
  },
  complete(argIndex, partial, ctx) {
    if (argIndex !== 0) {
      return [];
    }

    const needle = normalizeFileName(partial).toLowerCase();

    return ctx.files
      .filter((file) => file.run && file.name.toLowerCase().startsWith(needle))
      .map((file) => file.name);
  },
};
