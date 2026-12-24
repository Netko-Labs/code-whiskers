import { CUT_MARK, HUNK_RANGE_CHARS, PART_NOTE } from './constants'
import { readHunk, readSection, renderHunk } from './sections'
import type { DiffLine, SplitSection } from './types'

/** Fills one text after the other, starting the next when `maxChars` would be passed. */
export function pack(texts: string[], maxChars: number): string[] {
  const packed: string[] = []
  let current = ''
  for (const text of texts) {
    if (current && current.length + text.length > maxChars) {
      packed.push(current)
      current = ''
    }
    current += text
  }
  if (current) packed.push(current)
  return packed
}

function cutLine(line: DiffLine, room: number): DiffLine {
  if (line.text.length < room) return line
  const kept = line.text.slice(0, Math.max(1, room - CUT_MARK.length - 1))
  return { ...line, text: `${kept}${CUT_MARK}` }
}

/** A hunk too long for one part, as shorter hunks that keep their line numbers. */
function cutHunk(text: string, room: number): SplitSection {
  const hunk = readHunk(text)
  if (!hunk) return { parts: [text], isCut: false }
  const { heading, lines } = hunk
  const lineRoom = room - HUNK_RANGE_CHARS - heading.length
  const parts: string[] = []
  let isCut = false
  let taken: DiffLine[] = []
  let size = 0
  for (const line of lines) {
    const shown = cutLine(line, lineRoom)
    if (shown !== line && line.sign === '+') isCut = true
    if (taken.length > 0 && size + shown.text.length + 1 > lineRoom) {
      parts.push(renderHunk({ heading, lines: taken }))
      taken = []
      size = 0
    }
    taken.push(shown)
    size += shown.text.length + 1
  }
  parts.push(renderHunk({ heading, lines: taken }))
  return { parts, isCut }
}

/** One file's section as parts of at most `maxChars`, each a diff that stands on its own. */
export function splitSection(section: string, maxChars: number): SplitSection {
  if (section.length <= maxChars) return { parts: [section], isCut: false }
  const { header, hunks } = readSection(section)
  const head = header.includes(PART_NOTE) ? header : `${header}${PART_NOTE}\n`
  const room = maxChars - head.length
  const cut = hunks.map((hunk) =>
    hunk.length <= room ? { parts: [hunk], isCut: false } : cutHunk(hunk, room),
  )
  const bodies = pack(
    cut.flatMap(({ parts }) => parts),
    room,
  )
  return {
    parts: bodies.length > 0 ? bodies.map((body) => head + body) : [section],
    isCut: cut.some((hunk) => hunk.isCut),
  }
}
