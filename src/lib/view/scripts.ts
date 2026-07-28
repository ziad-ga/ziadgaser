// The two scripts that move between views, registered as virtual files so
// they are found by `ls` rather than documented anywhere.
//
// Exactly one is registered at a time — `ziadgaser.sh` while the professional
// view is up, `revert.sh` while retro is — so `ls` doubles as a state readout
// and there is no way to run the transition you are already in.
import type { FileRecord } from '../ngxos/navigation/files';
import { registerFile, unregisterFile } from '../ngxos/navigation/files';
import type { TerminalIO } from '../ngxos/core/registry';
import { PANIC_LOG, sleep, PANIC } from './controller.svelte';
import type { View } from '../view';

const ROUTE = '/';

// `cat` shows this. Written as a script that plausibly does what running it
// does, since anyone curious enough to read it has earned a real answer.
const ZIADGASER_SOURCE = `#!/bin/sh
# ziadgaser.sh — mount the other one.
#
# There are two of these. This is the one nobody was supposed to find.
# It is not a theme switch: it tears the current environment down and
# brings the 1998 build up in its place.
#
# Run it with:  ./ziadgaser.sh
# Come back with:  ./revert.sh

set -e

printf 'checking environment... '
[ -e /dev/crt0 ] || die 'no cathode ray tube found'

modprobe phosphor
mount -t crt /dev/crt0 /
exec /sbin/init --profile=1998
`;

const REVERT_SOURCE = `#!/bin/sh
# revert.sh — put it back.
#
# Recovers the stable environment. There is no glitch on the way out;
# coming home should feel like order returning, not another break-in.
#
# Run it with:  ./revert.sh

set -e

systemctl stop retro-compat.service
umount /dev/crt0

printf 'restoring...\\n'
exec /sbin/init --profile=default
`;

/** Prints the panic trace to the terminal while the page tears itself apart.
 *  The cadence is derived from PANIC.glitchMs so the last line lands just
 *  before the cut, however the glitch duration is later tuned. */
async function printPanic(io: TerminalIO): Promise<void> {
  const period = Math.floor(PANIC.glitchMs / (PANIC_LOG.length + 1));

  for (const line of PANIC_LOG) {
    io.print(line);
    await sleep(period);
  }
}

function ziadgaserScript(): FileRecord {
  return {
    name: 'ziadgaser.sh',
    route: ROUTE,
    executable: true,
    source: ZIADGASER_SOURCE,
    async run(_args, ctx) {
      // Emitted first, so the visual glitch and the terminal output start on
      // the same frame — they are one event, not a sequence.
      ctx.emit('ngxos:view-change', { to: 'retro' });
      await printPanic(ctx.io);
    },
  };
}

function revertScript(): FileRecord {
  return {
    name: 'revert.sh',
    route: ROUTE,
    executable: true,
    source: REVERT_SOURCE,
    async run(_args, ctx) {
      ctx.io.print({ kind: 'dim', text: 'stopping retro-compat.service...' });
      ctx.emit('ngxos:view-change', { to: 'professional' });
    },
  };
}

/** Registers the script that applies to `view` and removes the other. Called
 *  by the view controller on every state change. */
export function syncScripts(view: View): void {
  if (view === 'retro') {
    unregisterFile(ROUTE, 'ziadgaser.sh');
    registerFile(revertScript());
    return;
  }

  unregisterFile(ROUTE, 'revert.sh');
  registerFile(ziadgaserScript());
}
