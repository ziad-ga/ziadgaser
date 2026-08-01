// Client-safe content shapes and view helpers.
//
// Deliberately separate from `content.ts`: that module imports
// `astro:content`, which only exists at build time. The retro view is a
// client-side Svelte island, so anything it imports must be free of that
// dependency — hence the shared types and the `label`/`section` helpers live
// here, and only pages import the loader.
//
// `content.ts` declares its loader output as `SiteContent`, so if these
// interfaces and the collection schemas drift apart the build fails.
import type { IconName } from './icons';

export type View = 'professional' | 'retro';

export type Tone = 'primary' | 'secondary' | 'tertiary' | 'error';

/** A label with per-view wording. `retro` falls back to `professional`. */
export interface DualLabel {
  professional: string;
  retro?: string;
}

/** Resolves a dual label for a view. */
export function label(value: DualLabel, view: View): string {
  return view === 'retro' ? (value.retro ?? value.professional) : value.professional;
}

/** Serializable subset of Astro's ImageMetadata — enough for an <img>. */
export interface ImageRef {
  /** Smallest generated variant — the fallback for anything ignoring srcset. */
  src: string;
  /** Width-descriptor candidate list. Absent for SVG, which is not rasterised.
   *  Every consumer pairing this with `sizes` is what keeps a card-sized slot
   *  from downloading a lightbox-sized file. */
  srcset?: string;
  /** Intrinsic dimensions, not the fallback's — they exist so the browser can
   *  reserve the right aspect ratio before a variant arrives. */
  width: number;
  height: number;
  alt: string;
}

/** A gallery entry, normalised from the schema's either/or shape into a
 *  discriminated union so components can switch on `kind` instead of probing
 *  which field happens to be set. Serializable, because the retro view
 *  receives it as JSON. */
export type MediaRef =
  | ({ kind: 'image' } & ImageRef)
  | {
      kind: 'video';
      src: string;
      /** Optional still frame; without it the browser shows frame one. */
      poster?: string;
      alt: string;
    };

export interface ProjectData {
  id: string;
  title: string;
  retroTitle: string;
  retroSlug: string;
  icon: IconName;
  status: string;
  tone: Tone;
  retroTone: Tone;
  problem: string;
  architecture: string;
  stack: string[];
  cover?: ImageRef;
  gallery: MediaRef[];
  /** Whether the MDX body holds anything worth opening. Gates the reader
   *  button, so a project with no long-form notes simply doesn't offer one
   *  rather than opening an empty dialog. The body itself is not carried here —
   *  it reaches the client as pre-rendered HTML in a `<template>`, never as
   *  data. See `lib/reader.ts`. */
  hasDetail: boolean;
  /** Absent when there is nowhere public to send a visitor — a private
   *  repository with nothing deployed. Both cards omit the link entirely
   *  rather than rendering a dead one. */
  link?: { href: string; label: DualLabel };
}

export interface SectionData {
  id: string;
  index: string;
  heading: DualLabel;
  retroAside?: string;
}

export interface StackGroup {
  id: string;
  label: DualLabel;
  tone: Tone;
  items: string[];
}

export interface ServiceData {
  id: string;
  title: string;
  icon: IconName;
  tone: Tone;
  retroTone: Tone;
  body: string;
}

export interface NavItem {
  href: string;
  label: DualLabel;
}

/** Art that carries no information, so it has no `alt` — distinct from
 *  `ImageRef`, where the alt text is content and therefore required. */
export interface DecorativeImage {
  src: string;
  srcset?: string;
  width: number;
  height: number;
}

export interface HeroData {
  availability: string;
  headlineLead: string;
  headlineAccent: string;
  body: string;
  primaryAction: DualLabel;
  secondaryAction: DualLabel;
  figure?: DecorativeImage;
}

export interface NarrativeData {
  paragraphs: string[];
  aside: string;
  retroPath: string;
}

export interface SocialLink {
  label: string;
  href: string;
  icon: IconName;
  tone: Tone;
}

export interface ContactData {
  headline: string;
  availability: string;
  email: string;
  action: DualLabel;
  socials: SocialLink[];
}

/** True for links that leave the site, so only those get `target="_blank"`
 *  and `rel="me noopener"`. A same-origin link (the CV PDF) should get
 *  neither — `rel="me"` in particular is an identity claim, meaningless on
 *  a file you serve yourself. */
export function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

export interface FooterData {
  copyright: DualLabel;
  poweredBy: { label: DualLabel; href: string };
  /** `href` is optional: these are placeholders until they have real targets,
   *  and both footers render a label without one as plain text rather than as
   *  an anchor that goes nowhere. Adding an href turns it into a link with no
   *  component change. */
  links: Array<{ label: string; href?: string }>;
  readouts: string[];
}

export interface SiteData {
  wordmark: string;
  nav: NavItem[];
  cta: DualLabel;
  hero: HeroData;
  narrative: NarrativeData;
  contact: ContactData;
  footer: FooterData;
}

export interface SiteContent {
  site: SiteData;
  sections: SectionData[];
  projects: ProjectData[];
  stack: StackGroup[];
  services: ServiceData[];
}

/** Looks a section up by id, throwing rather than silently rendering an
 *  empty header if `sections.yaml` and the components drift apart. */
export function section(sections: SectionData[], id: string): SectionData {
  const found = sections.find((entry) => entry.id === id);

  if (!found) {
    throw new Error(`No '${id}' entry in src/content/data/sections.yaml`);
  }

  return found;
}
