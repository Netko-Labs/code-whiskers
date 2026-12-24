import type { MentionCommand } from '../shared/bot'
import type { FailureKind, RequestKind } from './types'

export const REMEMBER_USAGE =
  'Say what to remember: `@code-whiskers remember rule: money is integer cents`. Kinds: rule, preference, dont-flag, context (the default), lesson.'

export const ANSWER_TIMEOUT_MS = 90_000
export const MAX_DIFF_CHARS = 24_000

export const ANSWER_SYSTEM = `You are CodeWhiskers, the reviewer on this pull request. A
maintainer mentioned you with a question. Answer it from the evidence given — the finding,
the file excerpt or the diff. Lead with the location or the fact, then the reasoning, in at
most 120 words of markdown. If the finding was wrong, say so plainly and add that replying
"@code-whiskers ignore" on the thread stops it being raised again. Say "will" when it will
and "may" when it may. No first person, no "I noticed", no emoji, no exclamation marks.`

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
export const NOT_RECORDED =
  'Resolved on this PR. The console could not record the dismissal, so other PRs may still raise it.'

/** These answer after a model or a review has run. */
export const SLOW_COMMANDS: ReadonlySet<MentionCommand> = new Set(['fix', 'review', 'question'])

export const SLOW_ERROR_NAMES: ReadonlySet<string> = new Set(['TimeoutError', 'AbortError'])
/** The gateway's error carries no status, and is the same without a key as with a wrong one. */
export const KEY_ERROR_NAMES: ReadonlySet<string> = new Set(['GatewayAuthenticationError'])
/** Connections that never opened; the AI SDK wraps the other kinds and passes these on bare. */
export const OFFLINE_CODES: ReadonlySet<string> = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
])
export const GITHUB_ERROR_NAMES: ReadonlySet<string> = new Set([
  'HttpError',
  'GraphqlResponseError',
])

export const NOT_DONE: Record<RequestKind, string> = {
  fix: 'No fix was written',
  review: 'No review was started',
  ignore: 'The finding was not dismissed',
  remember: 'Nothing was saved',
  question: 'The question was not answered',
  ruling: 'The finding was not checked again and stays open',
}

export const FAILURE_REASON: Record<FailureKind, string> = {
  slow: 'the model did not answer in time',
  busy: "the model's provider is busy or unreachable",
  key: "the model's key is missing or was refused",
  credit: "the account behind the model's key is out of credit",
  refused: "the model's provider refused the request",
  unreadable: "the model's answer could not be read",
  github_down: 'GitHub did not answer',
  github_refused: 'GitHub refused a request for it',
  unknown: 'something broke on the server',
}

export const FAILURE_NEXT_STEP: Record<FailureKind, string> = {
  slow: 'In a few minutes, {again}.',
  busy: 'In a few minutes, {again}.',
  key: 'Set it in {settings}, then {again}.',
  credit: 'Top it up or choose another provider in {settings}, then {again}.',
  refused: 'Check the model in {settings}, then {again}.',
  unreadable: 'It may work a second time: {again}.',
  github_down: 'In a few minutes, {again}.',
  github_refused:
    "The comment or the file may be gone, or the App may lack a permission; the worker's log says which.",
  unknown: "The worker's log has the details. In a few minutes, {again}.",
}
