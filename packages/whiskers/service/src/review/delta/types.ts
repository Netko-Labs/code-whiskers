/** A push after a review: `own` is the pull request's part of it, `raw` all GitHub compares. */
export type Delta = {
  from: string
  own: string
  raw: string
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
