import { createHash } from 'node:crypto'
import type { SentryEvent, SentryException } from '@code-whiskers/whiskers-domain'
import { withoutCredentials } from '../shared/credentials'
import { KEY_HEAD_LENGTH, MAX_ISSUE_TITLE, MAX_KEY_BYTES, UNTITLED_EVENT } from './constants'
import { culpritFrameOf, culpritOf, hasFrames, stableCulpritOf, stackBesideOf } from './culprit'
import { filledWith } from './template'
import { withoutQuotedValues, withoutValues } from './variables'

/** Sentry's token for "the key this event would have had without a fingerprint". */
const DEFAULT_KEY = /^\{\{\s*default\s*\}\}$/

function present(text: string | null | undefined): string | undefined {
  return text?.trim() ? text : undefined
}

function exceptions(event: SentryEvent): SentryException[] {
  if (Array.isArray(event.exception)) return event.exception
  return event.exception?.values ?? []
}

// Sentry orders chained exceptions innermost cause first, so the thrown error is the last value.
function thrownException(event: SentryEvent): SentryException | undefined {
  return exceptions(event).at(-1)
}

/** Where in our code it was raised, for a reader. A release of Rust names its functions and no file. */
export function eventCulpritOf(event: SentryEvent): string | null {
  const own = thrownException(event)?.stacktrace
  const culprit = culpritOf(culpritFrameOf(hasFrames(own) ? own : stackBesideOf(event)))
  return culprit?.replace(/^:/, '').slice(0, MAX_ISSUE_TITLE) ?? null
}

function wordsOf(said: SentryEvent['logentry']): string | undefined {
  const { formatted, message, params } = said ?? {}
  return formatted ?? (message ? filledWith(message, params) : undefined)
}

/** What went wrong, as it read this time; never blank. Lists, alerts and reviews repeat it. */
export function messageOf(event: SentryEvent): string {
  const thrown = thrownException(event)
  const { message, logentry } = event
  const said = [
    [thrown?.type, thrown?.value].filter(present).join(': '),
    typeof message === 'string' ? message : wordsOf(message),
    wordsOf(logentry),
  ].map((text) => Bun.stripANSI(text ?? ''))
  return withoutCredentials(said.find(present) ?? UNTITLED_EVENT)
}

export function titleOf(event: SentryEvent): string {
  return messageOf(event).slice(0, MAX_ISSUE_TITLE)
}

export function levelOf(event: SentryEvent): string {
  return event.level ?? (exceptions(event).length > 0 ? 'error' : 'info')
}

/** A key too long for its index is kept as its start and a hash of all of it. */
function indexable(key: string): string {
  if (Buffer.byteLength(key) <= MAX_KEY_BYTES) return key
  const digest = createHash('sha256').update(key).digest('hex')
  return `${key.slice(0, KEY_HEAD_LENGTH)}|sha256:${digest}`
}

/** The template groups better than what it was filled with, so it is read first here. */
function messageKeyOf({ message, logentry }: SentryEvent): string {
  const text =
    present(typeof message === 'string' ? message : (message?.message ?? message?.formatted)) ??
    present(logentry?.message ?? logentry?.formatted) ??
    UNTITLED_EVENT
  return `msg|${withoutValues(text)}`
}

/** The thrown error and its top in-app frame, else the message. */
function defaultKeyOf(event: SentryEvent): string {
  const thrown = thrownException(event)
  if (!thrown) return messageKeyOf(event)
  const type = thrown.type ?? 'Error'
  // Without a type it is a message and the place it was sent from; its template stands beside it.
  const value = (thrown.type ? thrown.value : (event.logentry?.message ?? thrown.value)) ?? ''
  const culprit = stableCulpritOf(culpritFrameOf(thrown.stacktrace))
  if (!culprit) return `${type}|${withoutValues(value)}`
  return `${type}|${withoutValues(withoutQuotedValues(value, type))}|${culprit}`
}

/** An SDK's fingerprint wins, with `{{ default }}` in it standing for the default key. */
export function fingerprintOf(event: SentryEvent): string {
  const parts = event.fingerprint ?? []
  if (parts.length === 0) return indexable(defaultKeyOf(event))
  return indexable(
    parts.map((part) => (DEFAULT_KEY.test(part) ? defaultKeyOf(event) : part)).join('|'),
  )
}

/**
 * The key this event had when values, build hashes and the default token were still taken literally,
 * so an issue opened back then keeps its events. `null` when that key lumped unrelated errors.
 */
export function legacyFingerprintOf(event: SentryEvent): string | null {
  const parts = event.fingerprint ?? []
  if (parts.length > 0) return parts.some((part) => DEFAULT_KEY.test(part)) ? null : parts.join('|')
  const thrown = thrownException(event)
  if (thrown) {
    const culprit = culpritOf(culpritFrameOf(thrown.stacktrace))
    const identity = `${thrown.type ?? 'Error'}|${thrown.value ?? ''}`
    return culprit ? `${identity}|${culprit}` : identity
  }
  const { message, logentry } = event
  const text = present(
    typeof message === 'string' ? message : (message?.formatted ?? logentry?.message),
  )
  return text ? `msg|${text}` : null
}
