/** A heading and what stands below it; the text before the first heading has no title. */
export type MarkdownSection = {
  title: string
  text: string
}

/** What fits of a long text; `left` names the sections missing from it, in whole or in part. */
export type FittedText = {
  text: string
  left: string[]
}
