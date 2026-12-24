import type { CatExpressionName } from '@code-whiskers/ui/brand'
import { countOf, formatInteger } from '@/components/shared/stats'
import { LATEST_ISSUES_ONLY, WORKER_SILENT } from '../../../shared/console-data'
import type { ConsoleItem } from '../../../shared/console-model'
import type { SignalGaps } from '../types'
import { ATTENTION_KINDS, NO_GAPS, QUIET_LINE } from '../values'
import { isWorkerDown } from './gaps'

const LIST = new Intl.ListFormat('en', { type: 'conjunction' })

/** Loudest first: firing alerts, regressions, spikes, blocked or failed reviews, then new. */
export function attentionRank(item: ConsoleItem): number {
  if (item.kind === 'alert') return 0
  const badges = item.issue?.badges ?? []
  if (badges.includes('regressed')) return 1
  if (badges.includes('spiking')) return 2
  if (item.kind === 'review') return 3
  return item.issue ? 4 : 5
}

export function rankAttention(items: ConsoleItem[]): ConsoleItem[] {
  return [...items].sort(
    (a, b) =>
      attentionRank(a) - attentionRank(b) || (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0),
  )
}

function attentionKind(item: ConsoleItem): keyof typeof ATTENTION_KINDS {
  if (item.kind === 'alert') return 'alert'
  if (item.kind === 'log') return 'log'
  if (item.kind === 'review') return item.badge === 'FAILED' ? 'failed' : 'blocked'
  const badges = item.issue?.badges ?? []
  if (badges.includes('regressed')) return 'regressed'
  return badges.includes('spiking') ? 'spiking' : 'new'
}

/** Lists out of sight can only add; decisions out of sight can only take away. */
function boundOf({ missing, waiting, isCut }: SignalGaps): string {
  const unseen = [...missing, ...waiting]
  const mayHideMore = isCut || unseen.some((name) => name !== 'decisions')
  if (!unseen.includes('decisions')) return mayHideMore ? 'At least' : ''
  return mayHideMore ? 'About' : 'Up to'
}

export function headlineOf(count: number, gaps: SignalGaps = NO_GAPS): string {
  if (count === 0) {
    if (gaps.isRefused) return 'You don’t have access yet.'
    if (isWorkerDown(gaps)) return `${WORKER_SILENT}.`
    if (gaps.missing.length > 0) return 'Not everything loaded.'
    if (gaps.waiting.length > 0) return 'Nothing needs you so far.'
    return gaps.isCut ? 'Nothing recent needs you.' : 'Nothing needs you.'
  }
  const bound = boundOf(gaps)
  const things = count === 1 ? 'one thing needs' : `${formatInteger(count)} things need`
  const sentence = `${bound} ${things} you.`.trim()
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}`
}

function quietLineOf(gaps: SignalGaps): string {
  if (gaps.isRefused) {
    return 'This instance opens to members of the GitHub accounts that installed its App.'
  }
  if (isWorkerDown(gaps)) return 'Errors, reviews and logs are unknown until it does.'
  const isPartial = gaps.missing.length + gaps.waiting.length > 0
  if (isPartial) return 'What did load has nothing for you.'
  return gaps.isCut ? LATEST_ISSUES_ONLY : QUIET_LINE
}

/** "1 regression, 2 blocked pull requests and 4 new issues", loudest kind first. */
export function breakdownOf(items: ConsoleItem[], gaps: SignalGaps = NO_GAPS): string {
  if (items.length === 0) return quietLineOf(gaps)
  const counts = new Map<keyof typeof ATTENTION_KINDS, number>()
  for (const item of rankAttention(items)) {
    const kind = attentionKind(item)
    counts.set(kind, (counts.get(kind) ?? 0) + 1)
  }
  const parts = [...counts].map(([kind, count]) => {
    const [one, many] = ATTENTION_KINDS[kind]
    return countOf(count, one, many)
  })
  return `${LIST.format(parts)}.`
}

/** The ring behind the mouse closes when nothing is left, and breaks while an alert fires. */
export function expressionOf(items: ConsoleItem[], gaps: SignalGaps = NO_GAPS): CatExpressionName {
  if (items.some((item) => item.kind === 'alert')) return 'blocker'
  if (gaps.missing.length > 0) return 'confused'
  if (items.length > 0) return 'found'
  if (gaps.waiting.length > 0) return 'thinking'
  return gaps.isCut ? 'idle' : 'approved'
}
