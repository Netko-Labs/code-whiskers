import type { PrFile } from './types'

/** GitHub lists no more changed files than this, and does not say that it left some out. */
const MAX_LISTED_FILES = 3_000
const UNLISTED: PrFile = { filename: 'files past the first 3,000', status: 'unlisted', changes: 1 }
const UNSENT_LINES = /\n\[\w+; \d+ changed lines, but GitHub sends no patch for them\.\]\n$/

/**
 * Rebuild a git-style unified diff from the per-file patches GitHub lists. A file GitHub sends no
 * patch for keeps its header and a note, so it is still seen; so do the files it does not list.
 */
export function diffFromFiles(files: PrFile[]): string {
  const all = files.length < MAX_LISTED_FILES ? files : [...files, UNLISTED]
  return all.map(fileSection).join('')
}

/** A file that is not in this diff may still be one the pull request changes. */
export function isListCut(diff: string): boolean {
  return diff.endsWith(fileSection(UNLISTED))
}

/** Not a file, but the name of all those GitHub does not list. */
export const isUnlistedRest = (file: string): boolean => file === UNLISTED.filename

/** GitHub counts changed lines in this file but would not send them. */
export function hasUnsentLines(section: string): boolean {
  return UNSENT_LINES.test(section)
}

function patchNote({ status, changes = 0 }: PrFile): string {
  return changes > 0 && status !== 'removed'
    ? `[${status}; ${changes} changed lines, but GitHub sends no patch for them.]`
    : `[${status}; no patch from GitHub: binary, or nothing to show.]`
}

/**
 * Quoted as git does it when the header would be read back otherwise: the rest behind a line break
 * is another line, and a tab at the end git's own.
 */
function written(name: string): string {
  return /[\n\r]|\t$/.test(name) ? JSON.stringify(name) : name
}

function fileSection(file: PrFile): string {
  const to = file.filename
  const from = file.previousFilename ?? to
  const oldSide = written(`a/${from}`)
  const newSide = written(`b/${to}`)
  const header = [`diff --git ${oldSide} ${newSide}`]
  if (from !== to) header.push(`rename from ${written(from)}`, `rename to ${written(to)}`)
  header.push(
    file.status === 'added' ? '--- /dev/null' : `--- ${oldSide}`,
    file.status === 'removed' ? '+++ /dev/null' : `+++ ${newSide}`,
    file.patch?.replace(/\n$/, '') || patchNote(file),
  )
  return `${header.join('\n')}\n`
}
