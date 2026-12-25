import { clip } from '../../shared/words'
import { inert, splitHidden } from '../render'
import { MAX_REASON_CHARS } from './constants'

/** Said in the bot's name and as an item of lists, so on one line and with nothing hidden in it. */
export const inOneLine = (reason: string): string =>
  inert(clip(splitHidden(reason).said.replace(/\s+/g, ' '), MAX_REASON_CHARS))
