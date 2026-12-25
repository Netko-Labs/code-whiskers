import { withoutCredentials } from '../../shared/credentials'
import {
  ERROR_TYPE,
  HANDLER_WORDS,
  HOTSPOT_DIRECTORY_DEPTH,
  LOG_MASKS,
  LOG_PATTERN_CHARS,
  LOG_PATTERN_READ_CHARS,
  STACK_START,
  TELLING_MASKS,
} from './constants'

/** `apps/studio/src/components/x.tsx` → `apps/studio/src`; a root file sits in `.`. */
export function directoryOf(file: string, depth = HOTSPOT_DIRECTORY_DEPTH): string {
  const directories = file.split('/').slice(0, -1).filter(Boolean)
  return directories.slice(0, depth).join('/') || '.'
}

function masked(message: string, masks: typeof LOG_MASKS): string {
  return masks
    .reduce(
      (text, [varying, mask]) => text.replace(varying, mask),
      message.slice(0, LOG_PATTERN_READ_CHARS),
    )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LOG_PATTERN_CHARS)
}

/**
 * Two log lines are the same problem when they differ only in ids, counts, times and quoted
 * values — `user 42 failed` and `user 97 failed` group together. The start of a line decides.
 */
export function logPattern(message: string): string {
  return masked(message, LOG_MASKS)
}

/**
 * What a line or an issue's title says went wrong, without who caught it and the stack below. A
 * title comes without credentials, and a line has to read the same.
 */
export function tellingOf(message: string): string {
  const [said = ''] = message.slice(0, LOG_PATTERN_READ_CHARS).split(STACK_START, 1)
  const told = withoutCredentials(said.replace(HANDLER_WORDS, ''))
  return masked(told, TELLING_MASKS).toLowerCase()
}

/** A log often keeps the message of an error and loses its type. */
export function tellingsOfIssue(title: string): string[] {
  return [title, title.replace(ERROR_TYPE, '')].map(tellingOf)
}
