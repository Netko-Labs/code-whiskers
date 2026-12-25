import type { MemoryKind, MentionCommand } from './types'

export const COMMAND_WORDS: Record<string, MentionCommand> = {
  fix: 'fix',
  review: 'review',
  rereview: 'review',
  're-review': 'review',
  ignore: 'ignore',
  dismiss: 'ignore',
  remember: 'remember',
  learn: 'remember',
  help: 'help',
}

/** `ignore: …` and `ignore — …`, but the text of `ignore -1 …` and `ignore .env …` is kept whole. */
export const COMMAND_SEPARATOR = /^[.,:;!?`]*(?:\s+[–—:-]+(?=\s))?\s*/

/** The first word after `remember` picks the kind of note; without one it is context. */
export const MEMORY_KIND_WORDS: Record<string, MemoryKind> = {
  rule: 'rule',
  preference: 'preference',
  prefer: 'preference',
  "don't-flag": 'dont_flag',
  'dont-flag': 'dont_flag',
  ignore: 'dont_flag',
  context: 'context',
  lesson: 'lesson',
}
