import type { LoopVerdict } from '@code-whiskers/whiskers-domain'
import { MAX_ROUNDS } from '../loop'

export const BRIEF_MARKER = '<!-- whiskers-merge-brief -->'
/** The loop is over: a person takes it from here. */
export const ENDED_VERDICTS: ReadonlySet<LoopVerdict> = new Set(['mergeable', 'needs_human'])
export const HOTSPOT_LIMIT = 5
export const LIST_LIMIT = 8
export const MEMORY_LIMIT = 5
/** A finding withdrawn in the round that raised it leaves the review, and its title goes with it. */
export const LEFT_NO_TITLE = 'one raised in that same round; its conversation says why'
export const ANSWERS_UNKNOWN =
  'GitHub did not say what people answered there, so a blocker they settled may be missing here.'

export const HUMAN_REASON = {
  round_limit: `all ${MAX_ROUNDS} rounds are used up and not every blocker is cleared`,
  stalled:
    'two pushes in a row left the same blockers standing: they were checked again and still hold',
  unread: 'the reviewer could not read all of it',
} as const
