import type { UnreadFile } from '../../review-model'

export type UnreadGroup = {
  title: string
  description: string
  files: UnreadFile[]
}
