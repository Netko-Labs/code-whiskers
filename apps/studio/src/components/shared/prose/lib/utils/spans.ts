import type { ProseSpan } from '../types'
import { createSpanTree } from './span-tree'

const RICH_MARKS = /\\|`+|\*+|_+|~+|!?\[|\]|<|https?:\/\//g
const TITLE_MARKS = /`+|\*{2,}/g
/** What a run opens. One that is not here is only characters: `__name__` is an identifier. */
const OPENS = new Map([
  ['*', ['*']],
  ['**', ['**']],
  ['***', ['**', '*']],
  ['_', ['_']],
  ['~~', ['~~']],
])
const ESCAPABLE = /[!-/:-@[-`{-~]/
const WORD = /[\p{L}\p{N}_]/u
const LATIN_WORD = /\w/
const TARGET = /\]\(\s*<?([^\s()<>]+(?:\([^\s()<>]*\)[^\s()<>]*)?)>?(?:\s+"[^"]*")?\s*\)/y
const URL_AT = /<(https?:\/\/[^\s<>]+)>|https?:\/\/[^\s<>`"*]+/y
const AFTER_URL = '.,;:!?\'")]_~'
/** The only targets a page follows. Any other, a path or `javascript:`, is shown and not linked. */
const WEB = /^(?:https?:\/\/|mailto:)/i

/** Where each run of backticks is closed by a run of the same length. */
function codeEndsOf(text: string): Map<number, number> {
  const ends = new Map<number, number>()
  const later = new Map<number, number>()
  for (const { 0: run, index } of [...text.matchAll(/`+/g)].reverse()) {
    const end = later.get(run.length)
    if (end !== undefined) ends.set(index, end)
    later.set(run.length, index)
  }
  return ends
}

function matchAt(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at
  return pattern.exec(text)
}

/** A bare URL ends before the punctuation of the sentence it sits in. */
function urlAt(text: string, at: number): { href: string; end: number } | null {
  const match = matchAt(URL_AT, text, at)
  if (!match) return null
  const [url, bracketed] = match
  if (bracketed) return { href: bracketed, end: at + url.length }
  let extraParens = url.split(')').length - url.split('(').length
  let { length } = url
  while (AFTER_URL.includes(url.charAt(length - 1))) {
    if (url.charAt(length - 1) === ')') {
      if (extraParens <= 0) break
      extraParens -= 1
    }
    length -= 1
  }
  return { href: url.slice(0, length), end: at + length }
}

/** `snake_case`, `2*3*4`, `x**2` and `src/**` keep their characters. */
function flankOf(run: string, before: string, after: string) {
  if (before === '/') return { canOpen: false, canClose: false }
  const isSingle = run.length === 1
  const isInWord = isSingle ? WORD.test(before) : LATIN_WORD.test(before) && LATIN_WORD.test(after)
  return {
    canOpen: /\S/.test(after) && !isInWord,
    canClose: /\S/.test(before) && !(isSingle && WORD.test(after)),
  }
}

/**
 * One paragraph's words, code, emphasis and links. A mark nobody closed stays as it was written:
 * formatting never swallows evidence. A title reads only `code` and **bold**, because it often
 * sits inside a link.
 */
export function toSpans(text: string, isTitle = false): ProseSpan[] {
  const tree = createSpanTree()
  const codeEnds = codeEndsOf(text)
  let from = 0
  let next = 0
  const skipTo = (at: number, end: number) => {
    tree.text(text.slice(from, at))
    from = end
    next = end
  }

  for (const { 0: mark, index: at } of text.matchAll(isTitle ? TITLE_MARKS : RICH_MARKS)) {
    if (at < next) continue
    const end = at + mark.length

    if (mark.startsWith('`')) {
      const close = codeEnds.get(at)
      if (close === undefined) continue
      skipTo(at, close + mark.length)
      const code = text.slice(end, close)
      tree.add({ kind: 'code', text: code.trim() || code })
    } else if (mark === '\\') {
      if (!ESCAPABLE.test(text.charAt(end))) continue
      skipTo(at, end)
      next = end + 1
    } else if (mark === '<' || mark.startsWith('http')) {
      const url = urlAt(text, at)
      if (!url) continue
      skipTo(at, url.end)
      tree.add({ kind: 'link', href: url.href, spans: [{ kind: 'text', text: url.href }] })
    } else if (mark.endsWith('[')) {
      skipTo(at, end)
      tree.open(mark)
    } else if (mark === ']') {
      const [whole = '', href] = matchAt(TARGET, text, at) ?? []
      if (!href) continue
      skipTo(at, at)
      const label = tree.closeLabel()
      if (!label) continue
      skipTo(at, at + whole.length)
      if (WEB.test(href)) {
        const fallback: ProseSpan = { kind: 'text', text: label.isImage ? 'image' : href }
        tree.add({ kind: 'link', href, spans: label.spans.length > 0 ? label.spans : [fallback] })
      } else {
        for (const span of label.spans) tree.add(span)
        if (label.spans.length > 0) tree.text(' ')
        tree.add({ kind: 'code', text: href })
      }
    } else if (OPENS.has(mark)) {
      const { canOpen, canClose } = flankOf(mark, text.charAt(at - 1), text.charAt(end))
      if (!canOpen && !canClose) continue
      skipTo(at, end)
      const left = canClose ? tree.close(mark) : mark
      const opened = canOpen && OPENS.get(left)
      if (opened) opened.forEach(tree.open)
      else tree.text(left)
    }
  }

  skipTo(text.length, text.length)
  return tree.end()
}
