import { registerCommand } from '../core/registry';
import { helpCommand } from './help';
import { pwdCommand } from './pwd';
import { lsCommand } from './ls';
import { cdCommand } from './cd';
import { catCommand } from './cat';
import { shCommand } from './sh';
import { clearCommand } from './clear';
import { exitCommand } from './exit';

let registered = false;

export function registerBaseCommands(): void {
  if (registered) {
    return;
  }

  registered = true;

  registerCommand(helpCommand);
  registerCommand(pwdCommand);
  registerCommand(lsCommand);
  registerCommand(cdCommand);
  registerCommand(catCommand);
  registerCommand(shCommand);
  registerCommand(clearCommand);
  registerCommand(exitCommand);
}
