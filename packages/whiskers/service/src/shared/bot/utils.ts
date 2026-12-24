import { COMMAND_WORDS, MEMORY_BODY_MAX, MEMORY_KIND_WORDS } from './constants'
import type { ParsedMention, RememberRequest } from './types'

const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g

/**
 * True when `body` @-mentions the bot handle. The left lookbehind rejects
 * email addresses (`me@code-whiskers.io`); excluding `/` on the right rejects
 * npm-scope references (`@code-whiskers/logger`).
 */
export function isBotMention(body: string, handle: string): boolean {
  const escaped = handle.replace(REGEX_SPECIALS, '\\$&')
  return new RegExp(`(?<![\\w.@-])@${escaped}(?![\\w/-])`, 'i').test(body)
}

/**
 * True when `login` is the bot's own account — tolerant of the handle being
 * configured with or without the `[bot]` suffix and of case differences, so
 * the self-review skip can't silently no-op on a config-form mismatch.
 */
export function isBotLogin(login: string | null | undefined, handle: string): boolean {
  if (!login) return false
  const slug = handle.replace(/\[bot\]$/i, '').toLowerCase()
  // a misconfigured empty handle must never match anything
  if (!slug) return false
  const normalized = login.toLowerCase()
  return normalized === slug || normalized === `${slug}[bot]`
}

/**
 * `@code-whiskers fix`, `review` and `ignore` are commands; anything else after the mention is a
 * question. Only the first word counts, so "why does this fix fail?" stays a question.
 */
export function parseMention(body: string, handle: string): ParsedMention {
  const escaped = handle.replace(REGEX_SPECIALS, '\\$&')
  const after = body.split(new RegExp(`@${escaped}\\b`, 'i'))[1] ?? ''
  const text = after.trim()
  const first =
    text
      .split(/\s+/)[0]
      ?.toLowerCase()
      .replace(/[.,:;!?]+$/, '') ?? ''
  // Own keys only: `constructor` or `__proto__` must stay questions, not inherited "commands".
  const command = Object.hasOwn(COMMAND_WORDS, first) ? COMMAND_WORDS[first] : undefined
  return command
    ? { command, text: text.slice(first.length).trim() }
    : { command: 'question', text: text || body.trim() }
}

/** `rule: money is integer cents` → a rule; no recognised kind word → context. */
export function parseRemember(text: string): RememberRequest | null {
  const match = /^([\w'-]+)\s*:?\s*([\s\S]*)$/.exec(text.trim())
  const word = match?.[1]?.toLowerCase() ?? ''
  const isKind = Object.hasOwn(MEMORY_KIND_WORDS, word)
  const kind = isKind ? MEMORY_KIND_WORDS[word] : 'context'
  const body = (isKind ? (match?.[2] ?? '') : text).replace(/^[:\s]+/, '').trim()
  if (!kind || body.length < 3) return null
  return { kind, body: body.slice(0, MEMORY_BODY_MAX) }
}

/** Whether a mention decides the finding it is written under, rather than asking for something. */
export function isDecision({ command, text }: ParsedMention): boolean {
  return command === 'remember' ? parseRemember(text)?.kind === 'dont_flag' : command === 'ignore'
}
