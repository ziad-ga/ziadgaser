import type { CommandModule, TermLine } from '../core/registry';
import { listChildren } from '../navigation/routes';

export const lsCommand: CommandModule = {
  name: 'ls',
  aliases: ['dir'],
  description: "list files, and this page's sections",
  async run(_args, ctx) {
    const lines: TermLine[] = [];

    for (const child of listChildren(ctx.cwd)) {
      lines.push({ kind: 'accent', text: `${child.name}/` });
    }

    // Executables get the accent treatment, the way a real `ls` colours them
    // — which is also what makes `ziadgaser.sh` stand out enough to try.
    for (const file of ctx.files) {
      lines.push({
        kind: file.executable ? 'accent' : 'plain',
        text: file.executable ? `${file.name}*` : file.name,
      });
    }

    // Sections are listed by id, since that is the single token `cd` accepts.
    // The human label is appended as an annotation.
    for (const section of ctx.sections) {
      if (section.route === ctx.cwd) {
        lines.push({
          kind: 'kv',
          key: section.id,
          value: section.label === section.id ? '' : `— ${section.label}`,
        });
      }
    }

    if (lines.length === 0) {
      lines.push({ kind: 'plain', text: '(empty)' });
    }

    return { lines };
  },
};
