import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
// Imported from `zod` directly rather than re-exported from `astro:content`,
// which Astro 6 deprecates.
import { z } from 'zod';
import { icons } from './lib/icons';

// Every string a visitor reads lives in a collection, never in a component.
// Both views render the same entries — where they need different wording
// (the professional view's "Chronicles" vs retro's "QUEST_LOG") the entry
// carries both, keyed by view, so neither view owns the copy.

/** Which accent a card/row is tinted with. Both palettes define all four,
 *  but they do not agree on which accent suits which card — professional
 *  runs cyan/red/blue where retro runs lime/magenta/cyan — so entries can
 *  carry a `retroTone` override. It defaults to `tone`. */
const tone = z.enum(['primary', 'secondary', 'tertiary', 'error']);

/** Validated against the shared icon map, so a typo in YAML fails the build
 *  instead of rendering an empty square. */
const iconName = z.enum(Object.keys(icons) as [keyof typeof icons, ...Array<keyof typeof icons>]);

/** A label that reads differently in each view. `retro` falls back to
 *  `professional` (uppercased at the component level) when omitted. */
const dualLabel = z.object({
  professional: z.string(),
  retro: z.string().optional(),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      order: z.number(),
      title: z.string(),
      /** Retro renders titles as mission names; falls back to `title`. */
      retroTitle: z.string().optional(),
      /** Retro card's monitor-header slug, e.g. `STAGE_01_MAPS`. */
      retroSlug: z.string(),
      icon: iconName,
      /** Status pill on the professional cover, e.g. "WebGL" / "Real-time". */
      status: z.string(),
      tone,
      retroTone: tone.optional(),
      problem: z.string(),
      architecture: z.string(),
      stack: z.array(z.string()),
      cover: image().optional(),
      /** Optional extra frames; the professional view shows them as a
       *  3-up "Media Gallery" strip under the cover. */
      gallery: z
        .array(z.object({ src: image(), alt: z.string() }))
        .max(3)
        .optional(),
      link: z.object({
        href: z.string(),
        label: dualLabel,
      }),
    }),
});

const stack = defineCollection({
  loader: file('./src/content/data/stack.yaml'),
  schema: z.object({
    id: z.string(),
    order: z.number(),
    label: dualLabel,
    tone,
    items: z.array(z.string()),
  }),
});

const services = defineCollection({
  loader: file('./src/content/data/services.yaml'),
  schema: z.object({
    id: z.string(),
    order: z.number(),
    title: z.string(),
    icon: iconName,
    tone,
    retroTone: tone.optional(),
    body: z.string(),
  }),
});

/** Section headings + index numbers, one entry per page section. Drives
 *  both views' section headers and the terminal's `ls` output labels. */
const sections = defineCollection({
  loader: file('./src/content/data/sections.yaml'),
  schema: z.object({
    id: z.string(),
    order: z.number(),
    /** Two-digit gutter number ("01"), shown by both views. */
    index: z.string(),
    heading: dualLabel,
    /** Right-aligned monospace annotation, retro view only. */
    retroAside: z.string().optional(),
  }),
});

const site = defineCollection({
  loader: file('./src/content/data/site.yaml'),
  // site.yaml is a keyed map (one `main` entry), so the id comes from the
  // YAML key and is not part of the entry data — unlike the array-shaped
  // collections above, which carry their own `id` field.
  schema: z.object({
    wordmark: z.string(),
    tagline: z.string(),
    nav: z.array(
      z.object({
        href: z.string(),
        label: dualLabel,
      })
    ),
    cta: dualLabel,
    hero: z.object({
      availability: z.string(),
      headlineLead: z.string(),
      headlineAccent: z.string(),
      body: z.string(),
      primaryAction: dualLabel,
      secondaryAction: dualLabel,
    }),
    narrative: z.object({
      /** Retro renders these as `>`-prefixed log lines. */
      paragraphs: z.array(z.string()),
      /** Set apart by a rule in both views; retro prefixes it with `#`. */
      aside: z.string(),
      retroPath: z.string(),
    }),
    contact: z.object({
      headline: z.string(),
      availability: z.string(),
      action: dualLabel,
      socials: z.array(
        z.object({
          label: z.string(),
          href: z.string(),
          icon: iconName,
          tone,
        })
      ),
    }),
    footer: z.object({
      copyright: dualLabel,
      /** Attribution for the terminal. Both views render it. */
      poweredBy: z.object({
        label: dualLabel,
        href: z.string(),
      }),
      links: z.array(z.object({ label: z.string(), href: z.string() })),
      readouts: z.array(z.string()),
    }),
  }),
});

export const collections = { projects, stack, services, sections, site };
