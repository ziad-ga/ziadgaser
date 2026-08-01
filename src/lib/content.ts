// Build-time content loader. Imports `astro:content`, so this module must
// only ever be reached from `.astro` files — the retro view is a client-side
// island and imports its types and helpers from `./view` instead.
//
// Loading everything in one place, into the plain `SiteContent` shape, is
// what lets both views consume identical data despite one being static HTML
// and the other a hydrated Svelte tree.
import { getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import type { ImageRef, SiteContent, SiteData } from './view';

const byOrder = <T extends { data: { order: number } }>(a: T, b: T) => a.data.order - b.data.order;

/* Widths generated for every content image.
 *
 * Flattening ImageMetadata to a plain object is what lets both views share one
 * data shape, but it also means plain `<img>` rather than Astro's `<Image>` —
 * so nothing was resizing these, and the originals shipped untouched. A 1079px
 * phone screenshot was arriving at full size to fill a 371px card slot.
 *
 * Resizing happens here instead, and the flattened result carries a srcset so
 * the choice stays the browser's. The ladder is deliberately short: 400 covers
 * cards and thumbs, 800 covers those at 2x DPR, 1600 covers the lightbox on a
 * large or retina display. */
const VARIANT_WIDTHS = [400, 800, 1600] as const;

/** Build-time resize + WebP conversion, reduced to the serialisable shape.
 *  Returns the intrinsic aspect ratio in `width`/`height` so the browser can
 *  reserve space before any variant loads. */
async function toImageRef(image: ImageMetadata, alt: string): Promise<ImageRef> {
  // SVGs are vector and Astro passes them through unprocessed; asking for a
  // raster variant would rasterise them, which is strictly worse.
  if (image.format === 'svg') {
    return { src: image.src, width: image.width, height: image.height, alt };
  }

  // Never upscale: a source narrower than a rung would otherwise be blown up to
  // meet it, costing bytes for no detail. Always keep at least one variant.
  const widths = VARIANT_WIDTHS.filter((width) => width <= image.width);
  const ladder = widths.length > 0 ? widths : [image.width];

  const variants = await Promise.all(
    ladder.map((width) => getImage({ src: image, width, format: 'webp' }))
  );

  return {
    // The smallest variant is the fallback: browsers that ignore srcset are old
    // enough that they are also the ones least able to afford the large one.
    src: variants[0].src,
    srcset: variants.map((variant, i) => `${variant.src} ${ladder[i]}w`).join(', '),
    width: image.width,
    height: image.height,
    alt,
  };
}

async function loadSite(): Promise<SiteData> {
  const entries = await getCollection('site');
  const main = entries.find((entry) => entry.id === 'main');

  if (!main) {
    throw new Error("src/content/data/site.yaml is missing its 'main' entry");
  }

  const { hero, ...rest } = main.data;
  // Same treatment as a project cover — resized and flattened. `alt` is
  // discarded: the hero figure is decorative, which is the whole reason
  // `DecorativeImage` exists separately from `ImageRef`.
  const figure = hero.figure ? await toImageRef(hero.figure, '') : undefined;

  return {
    ...rest,
    hero: {
      ...hero,
      figure: figure && {
        src: figure.src,
        srcset: figure.srcset,
        width: figure.width,
        height: figure.height,
      },
    },
  };
}

/** The raw project entries, in the same order as `loadContent().projects`.
 *  `ProjectBodies.astro` needs the entries themselves, not the flattened data,
 *  because only `render()` can turn a deferred MDX body into HTML. */
export async function loadProjectEntries() {
  return (await getCollection('projects')).sort(byOrder);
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
    projects: await Promise.all(
      projectEntries.sort(byOrder).map(async ({ id, data, body }) => ({
        id,
        hasDetail: (body ?? '').trim().length > 0,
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
        // Resized and reduced to a plain object rather than passed as
        // ImageMetadata: this has to survive serialisation into the retro
        // island's props.
        cover: data.cover ? await toImageRef(data.cover, data.title) : undefined,
        // Collapsed to a discriminated union here so no component has to work
        // out which of `src`/`video` the author filled in. The schema has
        // already guaranteed exactly one of them is present.
        gallery: await Promise.all(
          (data.gallery ?? []).map(async (entry) =>
            entry.video
              ? {
                  kind: 'video' as const,
                  src: entry.video,
                  // The poster is an image, so it goes through the same ladder;
                  // only its smallest variant is ever needed as a still.
                  poster: entry.poster
                    ? (await toImageRef(entry.poster, entry.alt)).src
                    : undefined,
                  alt: entry.alt,
                }
              : {
                  kind: 'image' as const,
                  ...(await toImageRef(entry.src!, entry.alt)),
                }
          )
        ),
        link: data.link,
      }))
    ),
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
