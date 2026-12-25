import { clip } from '../../shared/words'
import { shareByNeed } from '../long-text'
import { MAX_WORDS_CHARS } from './constants'
import type { FittedLines } from './types'

/** Markdown, quotes and newlines carry no signal here — flatten and clip. */
export function condense(body: string, limit = MAX_WORDS_CHARS): string {
  const flat = body
    .replace(/```[\s\S]*?```/g, '[code]')
    .replace(/^>.*$/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  return clip(flat, limit)
}

/** Several texts in the room of one: a short one is told whole, and the long ones share the rest. */
export function condenseAll(bodies: string[], limit: number): string[] {
  const flat = bodies.map((body) => condense(body, limit))
  const rooms = shareByNeed(
    flat.map(({ length }) => length),
    limit,
  )
  return flat.map((words, at) => clip(words, rooms[at] ?? 0))
}

/** A titled list, first lines first; those there is no room for are counted. */
export function fitLines(title: string, lines: string[], room: number): FittedLines {
  if (lines.length === 0) return { text: '', hidden: 0 }
  const shown: string[] = []
  let left = room
  for (const line of lines) {
    if (line.length + 1 > left) continue
    shown.push(line)
    left -= line.length + 1
  }
  const hidden = lines.length - shown.length
  if (hidden > 0) shown.push(`- …and ${hidden} more`)
  return { text: `\n\n${title} (${lines.length}):\n${shown.join('\n')}`, hidden }
}
