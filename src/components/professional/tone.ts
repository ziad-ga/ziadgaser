// Tailwind cannot resolve class names built at runtime, so each view keeps
// an explicit tone -> class map. This is the professional view's reading of
// the four tones: cyan for technical highlights, electric blue for logic,
// cool grey for supporting detail, red for load/latency warnings.
import type { Tone } from '../../lib/view';

export interface ToneClasses {
  /** Body/label text in the accent. */
  text: string;
  /** Hover colour for a card title or link. */
  hoverText: string;
  /** Solid fill for indicator dots and pills. */
  fill: string;
  /** 2px left rule on elevated service cards. */
  leftBorder: string;
}

export const toneClasses: Record<Tone, ToneClasses> = {
  primary: {
    text: 'text-primary',
    hoverText: 'group-hover:text-primary',
    fill: 'bg-primary',
    leftBorder: 'border-l-primary',
  },
  secondary: {
    text: 'text-secondary',
    hoverText: 'group-hover:text-secondary',
    fill: 'bg-secondary',
    leftBorder: 'border-l-secondary',
  },
  tertiary: {
    text: 'text-tertiary',
    hoverText: 'group-hover:text-tertiary',
    fill: 'bg-tertiary',
    leftBorder: 'border-l-tertiary',
  },
  error: {
    text: 'text-error',
    hoverText: 'group-hover:text-error',
    fill: 'bg-error',
    leftBorder: 'border-l-error',
  },
};
