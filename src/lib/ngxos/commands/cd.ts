import type { CommandModule } from '../core/registry';
import { displayPath, listChildren, resolvePath, routeExists } from '../navigation/routes';
import { scrollToSection } from '../navigation/section-registry';

export const cdCommand: CommandModule = {
  name: 'cd',
  description: 'jump to a section on this page',
  usage: 'cd <section|..|~>',
  async run(args, ctx) {
    const target = args[0];

    if (!target) {
      const children = listChildren(ctx.cwd);

      if (children.length === 0) {
        return { lines: [{ kind: 'plain', text: displayPath(ctx.cwd) }] };
      }

      return {
        lines: [{ kind: 'plain', text: children.map((child) => `${child.name}/`).join('  ') }],
      };
    }

    const resolved = resolvePath(ctx.cwd, target);

    // Single-page site, so this only ever matches the root — but it keeps
    // `cd ~`, `cd .` and `cd ..` behaving like a shell instead of erroring.
    if (resolved && routeExists(resolved)) {
      return { lines: [{ kind: 'plain', text: displayPath(resolved) }] };
    }

    // `cd` accepts a section by its single-token id, but also — as a courtesy
    // — by its human label, which may be several words (`cd Project
    // Chronicles`), so every arg is joined back into one string rather than
    // silently truncating to the first word.
    const needle = args.join(' ').toLowerCase();
    const section = ctx.sections.find(
      (candidate) =>
        candidate.route === ctx.cwd &&
        (candidate.id.toLowerCase() === needle || candidate.label.toLowerCase() === needle)
    );

    if (section) {
      scrollToSection(section);
      return { lines: [{ kind: 'plain', text: `jumped to ${section.label}` }] };
    }

    return {
      lines: [{ kind: 'error', text: `cd: no such section: ${args.join(' ')}` }],
    };
  },
  complete(argIndex, partial, ctx) {
    if (argIndex !== 0) {
      return [];
    }

    // Offered by id only, not label — the id is what a completed insert has to
    // be, since it is a single token. The label courtesy-match in `run()` is
    // for typed-out input.
    const sectionIds = ctx.sections
      .filter((section) => section.route === ctx.cwd)
      .map((section) => section.id);

    const shortcuts = ctx.cwd === '/' ? ['~'] : ['..', '~'];
    const children = listChildren(ctx.cwd).map((child) => child.name);
    const needle = partial.toLowerCase();

    return Array.from(new Set([...children, ...sectionIds, ...shortcuts])).filter((candidate) =>
      candidate.toLowerCase().startsWith(needle)
    );
  },
};
