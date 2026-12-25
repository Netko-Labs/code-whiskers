import type { CheckOutput } from '../../src/review'

export type PostedCheck = {
  id: number
  head: unknown
  status: unknown
  conclusion: unknown
  output: CheckOutput
}
