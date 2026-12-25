import type { FailureKind } from '../review'
import type { MentionCommand } from '../shared/bot'
import type { RequestKind } from './types'

export const REMEMBER_USAGE =
  'Say what to remember: `@code-whiskers remember rule: money is integer cents`. Kinds: rule, preference, dont-flag, context (the default), lesson.'

/** Studio's limit for a note: every review reads them all. */
export const MEMORY_BODY_MAX = 600
/** Studio's limit for what stands beside a decision. */
export const DISMISSAL_NOTE_MAX = 500

export const ANSWER_TIMEOUT_MS = 90_000

export const ANSWER_SYSTEM = `You are CodeWhiskers, the reviewer on this pull request. A
maintainer mentioned you with a question. Answer it from the evidence given — the finding,
the file excerpt or the changes. Lead with the location or the fact, then the reasoning, in at
most 120 words of markdown. Of a large pull request you see a part: never say that something
is not in it when a file you were not shown may hold it; name that file. If the finding was
wrong, say so plainly and add that replying "@code-whiskers ignore" on the thread stops it
being raised again. Say "will" when it will and "may" when it may. No first person, no
"I noticed", no emoji, no exclamation marks.`

export const AGENT_ANSWER_SYSTEM = `You are CodeWhiskers, the reviewer on this pull request. A
coding agent that works on your findings asks about one. Answer it from the evidence given —
the finding and the file excerpt. Lead with the location or the fact, then say what the code
has to do for the finding to be settled, in at most 120 words of markdown. If the finding was
wrong, say so plainly and add that replying with kind "disagree" and the evidence gets it
checked and withdrawn. Say "will" when it will and "may" when it may. No first person, no
"I noticed", no emoji, no exclamation marks.`

export const NO_ANSWER = 'The model declined this question. Rephrase it and mention me again.'

export const NO_ANSWER_REASONS: ReadonlySet<string> = new Set(['content-filter', 'error'])

export const IGNORE_OUTSIDE_THREAD =
  'Reply `ignore` on one of my review comments to dismiss that finding.'
/** Studio's answer to an `ignore` that is older than the decision to bring the finding back. */
export const BROUGHT_BACK_STATUS = 409
export const BROUGHT_BACK =
  'Not dismissed: somebody brought this finding back in CodeWhiskers after that was written. To dismiss it now, ask again with `@code-whiskers ignore`.'
/** Not `only`: a console that did not answer in time may have recorded it for all of them. */
export const DISMISSED_HERE = 'Dismissed on this pull request, but others may still raise it'
export const REASON_CUT = `The note keeps the start of the reason: one takes ${MEMORY_BODY_MAX} characters.`
export const NOT_CLOSED = 'GitHub did not let CodeWhiskers resolve this conversation.'

/** These answer after a model or a review has run. */
export const SLOW_COMMANDS: ReadonlySet<MentionCommand> = new Set(['fix', 'review', 'question'])

export const NOT_SAVED = 'Nothing was saved'
/**
 * How the news begins that a request broke. Studio may have kept a dismissal or a note by then, and
 * takes the same one again without a second copy.
 */
export const NOT_DONE: Record<RequestKind, string> = {
  fix: 'No fix was written',
  review: 'No review was started',
  ignore: 'The finding may not have been dismissed',
  remember: 'The note may not have been saved',
  question: 'The question was not answered',
  ruling: 'The finding was not checked again and stays open',
}

export const FAILURE_NEXT_STEP: Record<FailureKind, string> = {
  slow: 'In a few minutes, {again}.',
  busy: 'In a few minutes, {again}.',
  limited: 'In a few minutes, {again}; if that does not help, check the quota with the provider.',
  key: 'Set it in {settings}, then {again}.',
  credit: 'Top it up or choose another provider in {settings}, then {again}.',
  forbidden: 'Check the key and the model in {settings}, then {again}.',
  refused: 'Check the model in {settings}, then {again}.',
  unreadable: 'It may work a second time: {again}.',
  github_down: 'In a few minutes, {again}.',
  github_refused:
    "The comment or the file may be gone, or the App may lack a permission; the worker's log says which.",
  unknown: "The worker's log has the details. In a few minutes, {again}.",
}
