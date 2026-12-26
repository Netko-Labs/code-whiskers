import type { Review } from '@code-whiskers/whiskers-domain'

/** What a review keeps of the change it has read, to know it again. */
export type ReadChange = NonNullable<Review['readChange']>
export type FileHeader = NonNullable<ReadChange['headers']>[number]
export type KnownFile = ReadChange['files'][string]

/** `change` is null when GitHub does not say of which versions the diff is made. */
export type ChangeOfCommit = {
  diff: string
  change: ReadChange | null
}

/** `text` is all that must be the same, `kept` null for a file without lines to show. */
export type FileOfChange = {
  path: string
  text: string
  header: FileHeader | null
  kept: KnownFile | null
}

/** What GitHub shows between two commits. Where no merge is among them, all of it is the author's. */
export type Compared = {
  raw: string
  hasMerge: boolean
}

/**
 * What lies between the last reviewed commit and this one, when that review is one to go on from.
 * `own` is the author's part of it, and `raw` all that GitHub compares: null after a rebase, when
 * that is nothing. `moves` is there when the pull request's change is the one that was read, and says
 * by file where its lines went.
 */
export type Delta = {
  from: string
  own: string
  raw: string | null
  moves?: ReadonlyMap<string, HunkMove[]>
}

/**
 * The change a review has read, now on another commit or another base branch. `again` are the files
 * that the base branch changed as well.
 */
export type SameChange = Required<Delta> & { again: string[] }

/**
 * Files of a change that start from another version now, of which all that the change does is read:
 * `again` because the base branch changed them as well, for the first time where the author has only
 * `begun` to change them, and `paired` where git shows them by another name since the push.
 */
export type MergedFiles = { again: string[]; begun: string[]; paired: string[] }

/**
 * The lines of a file that a pull request changes: those its diff has `shown` at the head, and the
 * `runs` of them at the last reviewed commit. `isAll` where nobody else has changed it since.
 */
export type OwnLines = {
  isAll: boolean
  shown: ReadonlySet<number>
  runs: readonly { from: number; to: number }[]
}

/** The line that a run of changed lines began at, the one it begins at now, and how many it has. */
export type HunkMove = {
  from: number
  to: number
  length: number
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
