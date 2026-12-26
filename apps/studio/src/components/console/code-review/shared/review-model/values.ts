import type { WhiskersSeverityCounts } from '@/integrations/whiskers'
import type { FindingSeverity } from './types'

export const SEVERITY_ORDER: FindingSeverity[] = ['critical', 'high', 'medium', 'low']

export const SEVERITY_RANK: Record<FindingSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

export const NONE_OPEN: WhiskersSeverityCounts = { critical: 0, high: 0, medium: 0, low: 0 }

/** Rounds the worker gives a pull request before it hands it to a person: its `MAX_ROUNDS`. */
export const ROUND_LIMIT = 5

/** How the worker opens the summary of a partial review, then names what it left out and why. */
export const PARTIAL_PATTERN = /^Partial review — \d+ of \d+ sections/
export const UNREAD_PREFIX = 'Not read in full: '
export const UNREAD_NAME = /([^,]+?) \((too long|no answer from the model)\)/g
export const UNANSWERED = 'no answer from the model'

/** How the worker opens the summary of a rebased or merged change that it had read before. */
export const SAME_CHANGE_PATTERN = /^The same change as (?:in [0-9a-f]{7}|on the old base branch)/
/** That line says how many files it has read again; beside what a push changed it begins with them. */
export const READ_AGAIN_PATTERN =
  /^(.+, with )?([\d,]+) files? read again that the base branch changed as well: /

/** How the summary of a review starts when its worker stopped before the review was done. */
export const INTERRUPTED_PATTERN = /^Interrupted:?\s*/

/** What a summary says when no model read anything; the last stands below what makes it partial. */
export const NOTHING_READ_PATTERN =
  /^(?:Nothing (?:was read|reviewable changed) —|Nothing reviewable of this pull request changed since [0-9a-f]{7};|Everything reviewable in this change is too long to read\.)/m

/** How a remark starts that names files of the change nobody opened. */
export const UNOPENED_PATTERN =
  /^(?:Not reviewed, as set under|Taken for build output and not read)/

export const NUMBER_WORDS = [
  'no',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
]

/** Mirrors the worker's matcher loosely: a model rewords the same finding on every push. */
export const SAME_TITLE = 0.5
export const NEARBY_TITLE = 0.3
export const LINE_WINDOW = 6

export const TITLE_STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'when',
  'can',
  'not',
  'are',
  'but',
  'its',
  'may',
  'will',
  'than',
  'then',
  'only',
])
