// View state machine and transition timings.
//
// `panicking` and `rebooting` are real states, not just animation flags: the
// professional DOM stays mounted and visible through `panicking` (it is what
// is tearing apart), and neither view is mounted during `rebooting` (the boot
// log owns the screen). Modelling them explicitly is what keeps the
// mount/unmount order and the visuals from drifting apart.
import type { View } from '../view';

export type ViewState = 'professional' | 'panicking' | 'retro' | 'rebooting';

export const viewState = $state({
  current: 'professional' as ViewState,
  /** True while a transition is running; blocks re-entrant triggers. */
  busy: false,
});

/** Which view a state is showing (or heading toward), for the file registry. */
export function activeView(state: ViewState): View {
  return state === 'retro' || state === 'panicking' ? 'retro' : 'professional';
}

/** professional -> retro. The glitch runs while the terminal prints its
 *  panic, then a hard cut. */
export const PANIC = {
  /** Chaos duration before the cut. Matches the terminal's panic output. */
  glitchMs: 1200,
  /** Black (with one frame of white) before retro mounts. */
  cutMs: 1500,
} as const;

/** retro -> professional. No glitch: cut to black, boot logs, clean snap. */
export const RECOVERY = {
  /** Black before the first log line, so the cut registers. */
  cutMs: 800,
  /** Gap between boot log lines. */
  linePeriodMs: 500,
  /** Beat on the last line before the professional view returns. */
  settleMs: 3200,
} as const;

/** Reduced motion keeps the shape of both transitions but drops the shake,
 *  the tearing and most of the duration. */
export const REDUCED = {
  cutMs: 160,
  linePeriodMs: 0,
  settleMs: 240,
} as const;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** systemd-flavoured recovery log. Ends on the line that explains what just
 *  happened, so the sequence reads as a story rather than filler. */
export const BOOT_LOG: ReadonlyArray<{ ok: boolean; text: string }> = [
  { ok: false, text: 'Rebooting into stable environment...' },
  { ok: true, text: 'Stopped Retrocomputing Compatibility Layer.' },
  { ok: true, text: 'Unmounted /dev/crt0.' },
  { ok: true, text: 'Reached target Shutdown.' },
  { ok: false, text: '' },
  { ok: true, text: 'Started Load Kernel Modules.' },
  { ok: true, text: 'Mounted /srv/portfolio.' },
  { ok: true, text: 'Started Design System (Obsidian Kinetic).' },
  { ok: true, text: 'Started Typography Daemon.' },
  { ok: true, text: 'Reached target Graphical Interface.' },
  { ok: false, text: '' },
  { ok: true, text: 'Recovery complete. Restoring professional environment.' },
];

/** Kernel panic output, printed to the terminal during the glitch. Timed so
 *  the last line lands just before the cut. */
export const PANIC_LOG: ReadonlyArray<{ kind: 'plain' | 'error' | 'dim'; text: string }> = [
  { kind: 'dim', text: 'checking environment... ok' },
  { kind: 'dim', text: 'requesting elevated presentation privileges... granted' },
  { kind: 'plain', text: 'loading /dev/crt0' },
  { kind: 'error', text: '' },
  { kind: 'error', text: 'Kernel panic - not syncing: VFS: Unable to mount root fs' },
  { kind: 'error', text: 'CPU: 0 PID: 1 Comm: portfolio Tainted: G  N' },
  { kind: 'error', text: 'Call Trace:' },
  { kind: 'error', text: '  render_professional_view+0x1f/0x40' },
  { kind: 'error', text: '  paint_glassmorphism+0x7c/0xd0' },
  { kind: 'error', text: '  ??? [obsidian_kinetic]' },
  { kind: 'dim', text: '---[ end trace 0000000000000000 ]---' },
];
