import type { WhiskersIssueDetail } from '@/integrations/whiskers'
import { shortRelease } from '../../../shared/issue-lifecycle'
import { MAX_SPREAD_SHARES } from '../constants'
import type { CountedValue, IssueSpreadView, SpreadRow } from '../types'

function rowOf(key: string, values: CountedValue[]): SpreadRow {
  const total = values.reduce((sum, { count }) => sum + count, 0)
  const sorted = [...values].sort((a, b) => b.count - a.count)
  const isCut = sorted.length > MAX_SPREAD_SHARES
  const shown = isCut ? sorted.slice(0, MAX_SPREAD_SHARES - 1) : sorted
  const other = sorted.slice(shown.length).reduce((sum, { count }) => sum + count, 0)
  return {
    key,
    shares: [...shown, ...(isCut ? [{ value: 'other', count: other }] : [])].map(
      ({ value, count }) => ({ value, percent: Math.round((count / total) * 100) }),
    ),
  }
}

/** What differs between the events, and what never does: the second is often where to look. */
export function spreadOf(detail: WhiskersIssueDetail): IssueSpreadView {
  const named = (rows: WhiskersIssueDetail['environments']) =>
    rows.map(({ name, count }) => ({ value: name, count }))
  const keys = [
    { key: 'environment', values: named(detail.environments) },
    {
      key: 'release',
      values: named(detail.releases).map((row) => ({ ...row, value: shortRelease(row.value) })),
    },
    ...detail.tags,
  ].filter(({ values }) => values.some(({ count }) => count > 0))
  return {
    varied: keys.filter(({ values }) => values.length > 1).map((row) => rowOf(row.key, row.values)),
    constant: keys.flatMap(({ key, values }) =>
      values.length === 1 && values[0] ? [{ key, value: values[0].value }] : [],
    ),
  }
}
