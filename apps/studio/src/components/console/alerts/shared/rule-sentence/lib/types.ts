import type { SentencePart } from '../../rule-copy'

export type RuleSentenceProps = {
  parts: SentencePart[]
  /** For a rule that is put away: nothing in it stands out. */
  isQuiet?: boolean
  className?: string
}
