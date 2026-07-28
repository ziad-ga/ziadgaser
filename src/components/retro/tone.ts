// The retro view's reading of the four tones: lime is the system phosphor,
// magenta is "interactive/alert", cyan is data, red is failure. Note this
// disagrees with the professional map on purpose — content entries carry a
// `retroTone` for exactly that reason.
import type { Tone } from '../../lib/view';

export interface ToneClasses {
  text: string;
  hoverText: string;
  fill: string;
  border: string;
  hoverBorder: string;
  leftBorder: string;
}

export const toneClasses: Record<Tone, ToneClasses> = {
  primary: {
    text: 'text-primary-fixed',
    hoverText: 'group-hover:text-primary-fixed',
    fill: 'bg-primary-fixed',
    border: 'border-primary-fixed',
    hoverBorder: 'hover:border-primary-fixed',
    leftBorder: 'border-l-primary-fixed',
  },
  secondary: {
    text: 'text-secondary-container',
    hoverText: 'group-hover:text-secondary-container',
    fill: 'bg-secondary-container',
    border: 'border-secondary-container',
    hoverBorder: 'hover:border-secondary-container',
    leftBorder: 'border-l-secondary-container',
  },
  tertiary: {
    text: 'text-tertiary-container',
    hoverText: 'group-hover:text-tertiary-container',
    fill: 'bg-tertiary-container',
    border: 'border-tertiary-container',
    hoverBorder: 'hover:border-tertiary-container',
    leftBorder: 'border-l-tertiary-container',
  },
  error: {
    text: 'text-error',
    hoverText: 'group-hover:text-error',
    fill: 'bg-error',
    border: 'border-error',
    hoverBorder: 'hover:border-error',
    leftBorder: 'border-l-error',
  },
};
