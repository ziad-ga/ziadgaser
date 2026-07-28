import type { CommandModule } from '../core/registry';
import { getFile, normalizeFileName } from '../navigation/files';

export const catCommand: CommandModule = {
  name: 'cat',
  description: 'print a file',
  usage: 'cat <file>',
  async run(args, ctx) {
    const target = args[0];

    if (!target) {
      return { lines: [{ kind: 'error', text: 'cat: missing operand' }] };
    }

    const file = getFile(ctx.cwd, normalizeFileName(target));

    if (!file) {
      return { lines: [{ kind: 'error', text: `cat: ${target}: no such file or directory` }] };
    }

    return { lines: [{ kind: 'ascii', text: file.source }] };
  },
  complete(argIndex, partial, ctx) {
    if (argIndex !== 0) {
      return [];
    }

    const needle = normalizeFileName(partial).toLowerCase();

    return ctx.files
      .filter((file) => file.name.toLowerCase().startsWith(needle))
      .map((file) => file.name);
  },
};
