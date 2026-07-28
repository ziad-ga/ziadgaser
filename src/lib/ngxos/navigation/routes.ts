// VFS-lite of the site's routes.
//
// nourgaser2.0 is a multi-page app, so its version modelled a tree of real
// pages and `cd` performed actual navigation. This site is one page, so the
// tree collapses to a single root and `cd` only ever moves between sections
// (see commands/cd.ts) — but `resolvePath`/`displayPath` are kept so `~`,
// `.` and `..` still behave like a shell, and so adding real sub-pages later
// is a matter of adding nodes here.
export interface RouteNode {
  name: string;
  path: string;
  children: RouteNode[];
}

const root: RouteNode = { name: '~', path: '/', children: [] };

/** Strips a single trailing slash (root stays `/`). */
export function normalizeRoutePath(path: string): string {
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

function findNode(path: string): RouteNode | undefined {
  const normalized = normalizeRoutePath(path);

  if (normalized === '/' || normalized === '') {
    return root;
  }

  const segments = normalized.split('/').filter(Boolean);
  let node = root;

  for (const segment of segments) {
    const next = node.children.find((child) => child.name === segment);

    if (!next) {
      return undefined;
    }

    node = next;
  }

  return node;
}

export function routeExists(path: string): boolean {
  return findNode(path) !== undefined;
}

export function listChildren(path: string): RouteNode[] {
  return findNode(path)?.children ?? [];
}

/** `/` displays as `~`; anything else keeps its path with a `~` prefix. */
export function displayPath(path: string): string {
  const normalized = normalizeRoutePath(path);

  return normalized === '/' || normalized === '' ? '~' : `~${normalized}`;
}

function parentOf(path: string): string {
  const segments = normalizeRoutePath(path).split('/').filter(Boolean);
  segments.pop();

  return segments.length ? `/${segments.join('/')}` : '/';
}

/** Resolves a `cd` argument against a starting directory. Supports `~`, `/`,
 *  `..`, `.`, plain child names and slash-joined paths. Returns `undefined`
 *  when the result doesn't name a real route. */
export function resolvePath(cwd: string, arg: string): string | undefined {
  const trimmed = arg.trim();

  if (!trimmed || trimmed === '.') {
    return routeExists(cwd) ? normalizeRoutePath(cwd) : undefined;
  }

  if (trimmed === '~' || trimmed === '/') {
    return '/';
  }

  let base = trimmed.startsWith('/') ? '/' : normalizeRoutePath(cwd);

  for (const segment of trimmed.split('/').filter(Boolean)) {
    if (segment === '~') {
      base = '/';
      continue;
    }

    if (segment === '..') {
      base = parentOf(base);
      continue;
    }

    if (segment === '.') {
      continue;
    }

    const next = findNode(base)?.children.find((child) => child.name === segment);

    if (!next) {
      return undefined;
    }

    base = next.path;
  }

  return routeExists(base) ? base : undefined;
}
