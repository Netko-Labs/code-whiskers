import { isReviewable } from '../chunk'
import { newSideLines, sourceLines } from '../grounding'
import { excerptOf, readAtHead } from '../ruling'
import type { HeadSource, RecheckInput, SourceReader } from './types'

/**
 * Files at the head, each looked up once. For one that GitHub does not hand out, too large or
 * refused, the lines the diff shows of it are what there is.
 */
export function createSourceReader({
  ref,
  headSha,
  diff,
  unreviewedPaths,
}: RecheckInput): SourceReader {
  const shown = newSideLines(diff)
  const known = new Map<string, Promise<HeadSource | null>>()
  const look = async (path: string): Promise<HeadSource | null> => {
    if (!isReviewable(path, unreviewedPaths)) return null
    const text = await readAtHead(ref, path, headSha)
    if (text !== null) return { text, lines: sourceLines(text) }
    const lines = shown.get(path)
    return lines ? { text: null, lines } : null
  }
  return (path) => {
    const source = known.get(path) ?? look(path)
    known.set(path, source)
    return source
  }
}

/** A file with its line numbers, whole when `room` allows, else around `lines`. */
export function numbered(
  { text, lines: known }: HeadSource,
  lines: number[],
  room: number,
): string {
  if (text !== null) return excerptOf(text, lines, room)
  return known
    .map(({ number, text: line }) => `${number}: ${line}`)
    .join('\n')
    .slice(0, room)
}
