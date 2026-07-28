import type { CommandModule } from '../core/registry';
import { closeTerminal } from '../core/kernel';

export const exitCommand: CommandModule = {
  name: 'exit',
  aliases: ['quit'],
  description: 'close the terminal',
  async run() {
    closeTerminal();
  },
};
