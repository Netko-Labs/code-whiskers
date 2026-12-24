/** A push after a review: `own` is the pull request's part of it, `raw` all GitHub compares. */
export type Delta = {
  from: string
  own: string
  raw: string
}

/** `line` is null when the push rewrote or removed it. */
export type Place = {
  file: string
  line: number | null
}
