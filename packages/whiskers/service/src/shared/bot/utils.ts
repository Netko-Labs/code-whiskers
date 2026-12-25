import { COMMAND_SEPARATOR, COMMAND_WORDS, MEMORY_KIND_WORDS } from './constants'
import type { ParsedMention, RememberRequest } from './types'

const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g
const QUOTED_LINE = /^ {0,3}>.*$/gm
const CODE_BLOCK = /```[\s\S]*?(?:```|$)/g
const CODE = /`[^`\n]+`/g
const ONLY_CODE = /^\s*`[^`\n]+`\s*$/
const AFTER_NAME = /^[,:]\s*/
const SENTENCE_END = /^(?:[.!?]|$)/
const FIRST_WORD = /^([a-z-]+)[.,:;!?`]*(?=\s|$)/i
const LETTER = /[\p{L}\p{N}]/u

/**
 * `body` with blanks for what somebody quoted or wrote as code: both repeat a command rather than
 * give it. One copied with its backticks, and nothing around it, is meant.
 */
function typedIn(body: string): string {
  const blank = (text: string) => ' '.repeat(text.length)
  const own = body.replace(QUOTED_LINE, blank).replace(CODE_BLOCK, blank)
  return ONLY_CODE.test(own) ? own : own.replace(CODE, blank)
}

/**
 * Where `body` @-mentions the bot handle, or -1. The left lookbehind rejects email addresses
 * (`me@code-whiskers.io`); excluding `/` on the right rejects npm-scope references
 * (`@code-whiskers/logger`).
 */
function mentionIn(body: string, handle: string): number {
  const escaped = handle.replace(REGEX_SPECIALS, '\\$&')
  return typedIn(body).search(new RegExp(`(?<![\\w.@-])@${escaped}(?![\\w/-])`, 'i'))
}

export function isBotMention(body: string, handle: string): boolean {
  return mentionIn(body, handle) >= 0
}

/**
 * `@code-whiskers fix`, `review` and `ignore` are commands; anything else is a question: what follows
 * the mention, or the whole comment when the mention ends a sentence. Only the first word counts, so
 * "why does this fix fail?" stays a question. So does "help me with this"; `help` stands alone, and
 * a comment that is the mention and nothing else means the same.
 */
export function parseMention(body: string, handle: string): ParsedMention {
  const at = mentionIn(body, handle)
  const after = at < 0 ? '' : body.slice(at + handle.length + 1).trim()
  const text = after.replace(AFTER_NAME, '')
  const first = FIRST_WORD.exec(text)?.[1]?.toLowerCase() ?? ''
  // Own keys only: `constructor` or `__proto__` must stay questions, not inherited "commands".
  const command = Object.hasOwn(COMMAND_WORDS, first) ? COMMAND_WORDS[first] : undefined
  const rest = text.slice(first.length).replace(COMMAND_SEPARATOR, '').trim()
  const isAlone = at >= 0 && !LETTER.test(body.slice(0, at) + text)
  if (isAlone || (command === 'help' && !LETTER.test(rest))) return { command: 'help', text: '' }
  return command && command !== 'help'
    ? { command, text: rest }
    : { command: 'question', text: SENTENCE_END.test(text) ? body.trim() : text }
}

/** `rule: money is integer cents` → a rule; no recognised kind word → context. */
export function parseRemember(text: string): RememberRequest | null {
  const match = /^([\w'-]+)\s*:?\s*([\s\S]*)$/.exec(text.trim())
  const word = match?.[1]?.toLowerCase() ?? ''
  const isKind = Object.hasOwn(MEMORY_KIND_WORDS, word)
  const kind = isKind ? MEMORY_KIND_WORDS[word] : 'context'
  const body = (isKind ? (match?.[2] ?? '') : text).replace(/^[:\s]+/, '').trim()
  if (!kind || body.length < 3) return null
  return { kind, body }
}

/** Whether a mention decides the finding it is written under, rather than asking for something. */
export function isDecision({ command, text }: ParsedMention): boolean {
  return command === 'remember' ? parseRemember(text)?.kind === 'dont_flag' : command === 'ignore'
}
