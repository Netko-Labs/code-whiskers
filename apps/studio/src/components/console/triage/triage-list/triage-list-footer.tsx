import { DataListFooter } from '@/components/shared/data-list'
import { countOf } from '@/components/shared/stats'
import { ISSUE_PAGE_SIZE } from '@/integrations/whiskers'
import { ONLY_LOADED, type TriageListFooterProps } from '../lib'

/** The issues that wait beyond the ones read, and what else the list could not hold. */
export function TriageListFooter({ model }: TriageListFooterProps) {
  const { beyond, notes, words } = model
  const next = Math.min(beyond.count ?? ISSUE_PAGE_SIZE, ISSUE_PAGE_SIZE)
  const said = words && beyond.hasMore ? [...notes, ONLY_LOADED] : notes
  if (!beyond.hasMore && said.length === 0) return null

  return (
    <DataListFooter
      more={
        beyond.hasMore && {
          noun: 'issues',
          isLoading: beyond.isLoading,
          isError: beyond.isError,
          onMore: beyond.read,
          label: `Load ${countOf(next, 'more issue')}`,
        }
      }
    >
      {said.join(' ')}
    </DataListFooter>
  )
}
