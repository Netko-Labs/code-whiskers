import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { BotCommand } from './types'

/** What to type on GitHub for the bot to do it: it answers to its own App's handle and to no other. */
export function callBot(command: BotCommand): string {
  return `@${whiskersEnvConfig.github.botHandle} ${command}`
}
