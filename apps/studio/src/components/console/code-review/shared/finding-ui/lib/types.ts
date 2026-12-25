import type { ReactNode } from 'react'
import type { WhiskersFinding } from '@/integrations/whiskers'
import type { ReviewedFinding } from '../../review-model'
import type { FindingToggle } from '../../review-thread'

/** A fix is told in a sentence, shown as code, or both. */
export type SuggestionParts = {
  words: string | null
  code: string | null
}

export type FindingFact = {
  label: string
  text: string
}

export type FindingProps = {
  entry: ReviewedFinding
  slug: string
}

export type FindingCardProps = FindingProps & {
  onToggle: FindingToggle
}

export type FindingRowProps = FindingCardProps & {
  /** At the end of the row: since when it is open, or how it ended. */
  note?: ReactNode
}

export type FindingRowsProps = {
  title: string
  description?: ReactNode
  /** Beside the title: how many, and what that means. */
  words: string
  /** In the order they are shown; without any there is no section. */
  entries: ReviewedFinding[]
  slug: string
  /** So many at first, the rest one press away. */
  limit?: number
  onToggle: FindingToggle
}

export type FindingQuoteProps = {
  finding: Pick<WhiskersFinding, 'evidence' | 'line'>
}
