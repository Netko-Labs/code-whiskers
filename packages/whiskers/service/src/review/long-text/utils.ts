import { posix } from 'node:path'
import {
  MAX_NAMED,
  MAX_TITLE_CHARS,
  MAX_WORDS,
  MIN_PART_CHARS,
  MISSING_MARK,
  NOTE_CHARS,
} from './constants'
import type { FittedText, MarkdownSection } from './types'

const HEADING = /^#{1,6}\s+(.*)/
const CODE_FENCE = /^\s*(?:```|~~~)/

/** What each text may take of a budget: a short one hands what it does not need to the others. */
export function shareByNeed(needs: number[], budget: number): number[] {
  const shares = needs.map(() => 0)
  const smallestFirst = needs.map((need, at) => ({ need, at })).sort((a, b) => a.need - b.need)
  let left = budget
  for (const [done, { need, at }] of smallestFirst.entries()) {
    const share = Math.min(need, Math.floor(left / (needs.length - done)))
    shares[at] = share
    left -= share
  }
  return shares
}

/** Cuts markdown at its headings; a `#` in a code block is none. */
export function markdownSections(text: string): MarkdownSection[] {
  const sections: { title: string; lines: string[] }[] = [{ title: '', lines: [] }]
  let isCode = false
  for (const line of text.split('\n')) {
    if (CODE_FENCE.test(line)) isCode = !isCode
    const title = isCode ? undefined : HEADING.exec(line)?.[1]?.slice(0, MAX_TITLE_CHARS)
    if (title === undefined) sections.at(-1)?.lines.push(line)
    else sections.push({ title: title.replace(/[\s#]+$/, ''), lines: [line] })
  }
  return sections
    .map(({ title, lines }) => ({ title, text: lines.join('\n') }))
    .filter((section) => section.text.trim())
}

/** What prose calls these files by: their folders, their names, and what the names end in. */
function wordsOf(files: string[]): string[] {
  const words = files.flatMap((file) => {
    const { dir, name, ext } = posix.parse(file.toLowerCase())
    return [...dir.split('/'), name, ext]
  })
  return [...new Set(words)].filter((word) => word.length > 2).slice(0, MAX_WORDS)
}

/** The sections that speak of `files` first; a word every section has tells none of them apart. */
function byCloseness(sections: MarkdownSection[], files: string[]): number[] {
  const texts = sections.map(({ text }) => text.toLowerCase())
  const scores = texts.map(() => 0)
  for (const word of wordsOf(files)) {
    const having = texts.flatMap((text, at) => (text.includes(word) ? [at] : []))
    for (const at of having) scores[at] = (scores[at] ?? 0) + 1 / having.length
  }
  return sections.map((_, at) => at).sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0) || a - b)
}

function beginningOf(text: string, room: number): string {
  if (text.length <= room) return text
  if (room < MIN_PART_CHARS) return ''
  const end = room - MISSING_MARK.length - 1
  const lineEnd = text.lastIndexOf('\n', end)
  return `${text.slice(0, lineEnd > end / 2 ? lineEnd : end)}\n${MISSING_MARK}`
}

/** The first few by name, the others by their number. */
export function named(titles: string[]): string {
  const more = titles.length - MAX_NAMED
  const first = titles.slice(0, MAX_NAMED).map((title) => (title ? `“${title}”` : 'the beginning'))
  return `${first.join(', ')}${more > 0 ? ` and ${more} more` : ''}`
}

/**
 * As much of a long markdown text as `room` holds: the sections that speak of the changed files
 * first, then from the top. They keep their order, with a mark where one is missing.
 */
export function fitText(text: string, room: number, files: string[]): FittedText {
  if (text.length <= room) return { text, left: [] }
  const sections = markdownSections(text)
  const shown = new Map<number, string>()
  let left = room - NOTE_CHARS
  for (const at of byCloseness(sections, files)) {
    const part = beginningOf(sections[at]?.text ?? '', left)
    if (!part) continue
    shown.set(at, part)
    left -= `${part}\n${MISSING_MARK}\n`.length
  }

  const lines = sections.flatMap((_, at) => {
    const part = shown.get(at)
    if (part !== undefined) return [part]
    return at === 0 || shown.has(at - 1) ? [MISSING_MARK] : []
  })
  const missing = sections.filter((_, at) => !shown.has(at)).map(({ title }) => title)
  if (missing.length > 0) lines.push(`[Left out for want of room: ${named(missing)}]`)
  const isCut = (section: MarkdownSection, at: number) => shown.get(at) !== section.text
  return { text: lines.join('\n'), left: sections.filter(isCut).map(({ title }) => title) }
}
