// Build-time content loader. Imports `astro:content`, so this module must
// only ever be reached from `.astro` files — the retro view is a client-side
// island and imports its types and helpers from `./view` instead.
//
// Loading everything in one place, into the plain `SiteContent` shape, is
// what lets both views consume identical data despite one being static HTML
// and the other a hydrated Svelte tree.
import { getCollection } from 'astro:content';
import type { SiteContent, SiteData } from './view';

const byOrder = <T extends { data: { order: number } }>(a: T, b: T) => a.data.order - b.data.order;

async function loadSite(): Promise<SiteData> {
  const entries = await getCollection('site');
  const main = entries.find((entry) => entry.id === 'main');

  if (!main) {
    throw new Error("src/content/data/site.yaml is missing its 'main' entry");
  }

  return main.data;
}

export async function loadContent(): Promise<SiteContent> {
  const [site, sectionEntries, projectEntries, stackEntries, serviceEntries] = await Promise.all([
    loadSite(),
    getCollection('sections'),
    getCollection('projects'),
    getCollection('stack'),
    getCollection('services'),
  ]);

  return {
    site,
    sections: sectionEntries.sort(byOrder).map(({ data }) => ({
      id: data.id,
      index: data.index,
      heading: data.heading,
      retroAside: data.retroAside,
    })),
    projects: projectEntries.sort(byOrder).map(({ id, data }) => ({
      id,
      title: data.title,
      retroTitle: data.retroTitle ?? data.title.toUpperCase(),
      retroSlug: data.retroSlug,
      icon: data.icon,
      status: data.status,
      tone: data.tone,
      retroTone: data.retroTone ?? data.tone,
      problem: data.problem,
      architecture: data.architecture,
      stack: data.stack,
      // Reduced to a plain object rather than passed as ImageMetadata: this
      // has to survive serialisation into the retro island's props.
      cover: data.cover
        ? {
            src: data.cover.src,
            width: data.cover.width,
            height: data.cover.height,
            alt: data.title,
          }
        : undefined,
      gallery: (data.gallery ?? []).map((frame) => ({
        src: frame.src.src,
        width: frame.src.width,
        height: frame.src.height,
        alt: frame.alt,
      })),
      link: data.link,
    })),
    stack: stackEntries.sort(byOrder).map(({ data }) => ({
      id: data.id,
      label: data.label,
      tone: data.tone,
      items: data.items,
    })),
    services: serviceEntries.sort(byOrder).map(({ data }) => ({
      id: data.id,
      title: data.title,
      icon: data.icon,
      tone: data.tone,
      retroTone: data.retroTone ?? data.tone,
      body: data.body,
    })),
  };
}
