/** A change on its way, and the things it is about. */
export interface OwnWrite {
  about: ReadonlySet<string>
  answer: Promise<unknown>
}
