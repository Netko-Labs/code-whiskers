import { asCode, listed } from '../../shared/words'
import {
  filesIn,
  isReviewable,
  isTakenForOutput,
  listedAs,
  oldPathOf,
  pathOf,
  sectionsOf,
} from '../chunk'
import { fetchPrDiff, type PrRef } from '../github'
import { LEFT_OUT, MAX_NAMED_LEFT_OUT, TAKEN_FOR_OUTPUT } from './constants'

/** The end of a remark that does not name every file it is about. */
const UNNAMED = / and \d+ more(?:, by ((?:(?:, )?`[^`]+`)+))?\.$/

export const isOnFiles = (remark: string): boolean =>
  remark.startsWith(LEFT_OUT) || remark.startsWith(TAKEN_FOR_OUTPUT)

/**
 * The files nobody opens because the repository lists them. When there are too many to name, the
 * patterns that took them in say which they were, to a reader and to the next review.
 */
export function leftOutRemark(files: string[], by: string[]): string {
  const patterns = by.map(asCode)
  // A pattern that cannot be written as code says something else, and then rather none is named.
  const isExact = by.every((pattern, at) => patterns[at] === `\`${pattern}\``)
  const isCut = files.length > MAX_NAMED_LEFT_OUT
  const names = listed(files.map(asCode), MAX_NAMED_LEFT_OUT)
  return `${LEFT_OUT}${names}${isCut && isExact ? `, by ${patterns.join(', ')}` : ''}.`
}

/** Whether nobody opened the file, as far as the remark can tell: in doubt that is so. */
function isAbout(remark: string, file: string): boolean {
  if (remark.includes(asCode(file))) return true
  const unnamed = UNNAMED.exec(remark)
  if (!unnamed) return false
  if (remark.startsWith(TAKEN_FOR_OUTPUT)) return isTakenForOutput(file, [])
  const [, by] = unnamed
  if (!by) return true
  const patterns = by.split('`').filter((_, at) => at % 2 === 1)
  return listedAs(file, patterns) === true
}

/**
 * Whether an earlier review did not open a file that is read now. Then the repository's list changed,
 * and nobody knows what the file had changed before.
 */
export function isOpenedNow(
  remarks: string[],
  files: string[],
  unreviewed: readonly string[],
): boolean {
  const unopened = remarks.filter(isOnFiles)
  return files.some(
    (file) => isReviewable(file, unreviewed) && unopened.some((remark) => isAbout(remark, file)),
  )
}

/** The same for a push that is not read itself. GitHub is asked only when there were such files. */
export async function isOpenedSince(
  ref: PrRef,
  remarks: string[],
  unreviewed: readonly string[],
): Promise<boolean> {
  if (!remarks.some(isOnFiles)) return false
  return isOpenedNow(remarks, filesIn(await fetchPrDiff(ref)), unreviewed)
}

/** Whether a push moves one of `files` to where files are read: its diff shows only what else it changed. */
export function isMovedIn(push: string, files: string[], unreviewed: readonly string[]): boolean {
  return sectionsOf(push).some((section) => {
    const file = pathOf(section)
    const wasRead = isReviewable(oldPathOf(section), unreviewed)
    return !wasRead && isReviewable(file, unreviewed) && files.includes(file)
  })
}
