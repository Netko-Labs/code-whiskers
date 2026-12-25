import type { Review } from '@code-whiskers/whiskers-domain'

/** What a review keeps of the change it has read, to know it again. */
export type ReadChange = NonNullable<Review['readChange']>

/** `text` is all that must be the same, `kept` null for a file without lines to show. */
export type FileOfChange = {
  path: string
  text: string
  kept: ReadChange['files'][string] | null
}

/** What lies between the last reviewed commit and this one, when that review is one to go on from. */
export type Delta = Pushed | SameChange

/** A push after a review: `own` is the pull request's part of it, `raw` all GitHub compares. */
export type Pushed = {
  from: string
  own: string
  raw: string
}

/**
 * The change that review has read, now on another commit or another base branch. GitHub compares a
 * rebased commit with nothing, so there is no `raw`. `own` is what the change does to the files that
 * the base branch changed as well, and `moves` says by file where its hunks went.
 */
export type SameChange = {
  from: string
  own: string
  raw: null
  moves: ReadonlyMap<string, HunkMove[]>
}

/** The line a hunk began at, and the one it begins at now. */
export type HunkMove = {
  from: number
  to: number
}

/**
 * What came of a change that was read before: `again` are the files read here once more, `isWhole`
 * whether that is all that had to be, and `settled` how many blockers the last review had too many.
 */
export type SecondLook = {
  again: string[]
  isWhole: boolean
  settled: number
}

/** `line` is null when the push rewrote or removed it, and `near` the line that stands there now. */
export type Place = {
  file: string
  line: number | null
  near?: number
}

export type DescriptionContext = {
  text: string
  isCut: boolean
}
