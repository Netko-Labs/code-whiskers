import type { UnreadFile } from '../../review-model'

export type ListHintProps = {
  repo: string
  count: number
}

export type UnreadGroup = {
  title: string
  description: string
  files: UnreadFile[]
  /** Somebody who has read them can have them left out of the review. */
  isListable: boolean
}
