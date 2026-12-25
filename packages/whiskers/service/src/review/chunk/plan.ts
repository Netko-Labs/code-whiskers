import { hasUnsentLines } from '../files-diff'
import {
  MAX_CHUNK_CHARS,
  MAX_SECTIONS_PER_FILE,
  MIN_SPLIT_CHARS,
  OUTPUT_FOLDER,
  SKIP_PATTERNS,
} from './constants'
import { isDeletion, pathOf, readSection, sectionsOf } from './sections'
import { pack, splitSection } from './split'
import type { ChunkPlan } from './types'

/** Not a lockfile, a bundle, a picture or anything else a reviewer has nothing to say about. */
export function isReviewable(file: string): boolean {
  return !SKIP_PATTERNS.some((pattern) => pattern.test(file))
}

/** Skipped for the name of its folder alone: somebody may have written it all the same. */
export function isTakenForOutput(file: string): boolean {
  const matching = SKIP_PATTERNS.filter((pattern) => pattern.test(file))
  return matching.length > 0 && matching.every((pattern) => pattern === OUTPUT_FOLDER)
}

/** Nothing of a deleted file is left to have a problem; past one chunk the fact is enough. */
function deletionNote(section: string): string {
  const { header, hunks } = readSection(section)
  const lines = hunks.join('').split('\n').length - hunks.length - 1
  return `${header}[The whole file is deleted: ${lines} lines.]\n`
}

/**
 * What the reviewer is asked to read, in chunks of at most `maxChars`, and the changed files it
 * will not see whole: too many parts, a line longer than a chunk, or no patch from GitHub.
 */
export function planChunks(diff: string, maxChars = MAX_CHUNK_CHARS): ChunkPlan {
  const kept: string[] = []
  const unread: ChunkPlan['unread'] = []
  for (const section of sectionsOf(diff)) {
    const file = pathOf(section)
    if (!isReviewable(file)) continue
    if (hasUnsentLines(section)) {
      unread.push({ file, sections: 1 })
      continue
    }
    if (section.length > maxChars && isDeletion(readSection(section).header)) {
      kept.push(deletionNote(section))
      continue
    }
    const { parts, isCut } = splitSection(section, maxChars)
    kept.push(...parts.slice(0, MAX_SECTIONS_PER_FILE))
    const left = Math.max(0, parts.length - MAX_SECTIONS_PER_FILE) + (isCut ? 1 : 0)
    if (left > 0) unread.push({ file, sections: left })
  }
  return { chunks: pack(kept, maxChars), unread }
}

/** One file's chunk, halved between or inside its hunks; `[chunk]` when that cannot shorten it. */
function halvesOfFile(chunk: string): string[] {
  if (chunk.length < MIN_SPLIT_CHARS) return [chunk]
  const { parts, isCut } = splitSection(chunk, Math.ceil(chunk.length * 0.6))
  return isCut ? [chunk] : parts
}

/**
 * Halve a chunk on file boundaries, or inside the file when there is only one. A chunk that times
 * out is usually just too much for the model to answer inside the window, and two smaller prompts
 * almost always land where a retry of the same one would time out again.
 * Returns `[chunk]` when there is nothing to split on.
 */
export function splitChunk(chunk: string): string[] {
  const sections = sectionsOf(chunk)
  if (sections.length < 2) return halvesOfFile(chunk)

  const half = chunk.length / 2
  let taken = 0
  let cut = 0
  for (const [index, section] of sections.entries()) {
    taken += section.length
    cut = index + 1
    if (taken >= half) break
  }
  // A single section larger than half would otherwise claim every one of them.
  if (cut >= sections.length) cut = sections.length - 1

  return [sections.slice(0, cut).join(''), sections.slice(cut).join('')]
}
