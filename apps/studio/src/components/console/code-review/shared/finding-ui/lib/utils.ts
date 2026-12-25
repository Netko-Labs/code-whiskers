import { FACT_DOT } from '@/shared/facts'
import { upperFirst } from '@/shared/letter-case'
import { isBlocking, type ReviewedFinding } from '../../review-model'
import type { FindingFact, SuggestionParts } from './types'
import { RECHECK_LABEL } from './values'

const FENCE = /```[\w-]*\n([\s\S]*?)\n?```/g
const INLINE_CODE = /`[^`]*`/g
const SENTENCE_START = /^[A-Z][a-z’']*\s/
const CODE_MARK = /[;{}=<>()[\]$]/

const isSentence = (line: string): boolean =>
  SENTENCE_START.test(line) || !CODE_MARK.test(line.replace(INLINE_CODE, ''))

/** A model answers with a sentence, a bare snippet or a fenced one, and does not say which. */
export function suggestionParts(suggestion: string | null): SuggestionParts {
  const text = suggestion?.trim()
  if (!text) return { words: null, code: null }

  const fences = [...text.matchAll(FENCE)]
  const [fence] = fences
  if (fence && fences.length === 1) {
    const words = text.replace(fence[0], '').trim()
    return { words: words || null, code: fence[1] ?? null }
  }
  const isWords = fences.length > 1 || (!text.includes('\n') && isSentence(text))
  return isWords ? { words: text, code: null } : { words: null, code: text }
}

/** How bad and of what kind; since when, once there was an earlier round to have it from. */
export function factWords({ finding, reportedBy }: ReviewedFinding): string {
  const { severity, category, sinceRound } = finding
  const isSinceTelling = !!sinceRound && (reportedBy.round ?? 0) > 1
  return [severity, category, isSinceTelling && `since round ${sinceRound}`]
    .filter(Boolean)
    .join(FACT_DOT)
}

/** What the button at a finding does, beyond its one word. */
export function decisionHint({ finding, isDismissed }: ReviewedFinding): string {
  if (isDismissed) return 'Whiskers may raise it again'
  return isBlocking(finding.severity)
    ? 'Whiskers stops raising it, and it no longer holds the merge'
    : 'Whiskers stops raising it'
}

/** What it takes to settle it. What a later push still lacked says more than what was asked first. */
export function factsOf({ finding, status, dismissal }: ReviewedFinding): FindingFact[] {
  const { recheck, recheckReason, doneWhen, suggestion } = finding
  const facts = [
    { label: 'Dismissed', text: dismissal && upperFirst(dismissal) },
    { label: status === 'open' ? RECHECK_LABEL[recheck ?? ''] : undefined, text: recheckReason },
    { label: 'Done when', text: doneWhen },
    { label: 'Suggestion', text: suggestionParts(suggestion).words },
  ]
  return facts.flatMap(({ label, text }) => (label && text ? [{ label, text }] : []))
}
