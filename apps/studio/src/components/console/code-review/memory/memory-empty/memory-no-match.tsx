import { Button } from '@code-whiskers/ui/components/button'
import { NoMatches } from '@/components/shared/empty-state'
import { countOf } from '@/components/shared/stats'
import { isShown, type MemoryNoMatchProps, TAB_LABEL } from '../lib'

/** A review leads to a note by its words: when it was retired since, this says where it is. */
export function MemoryNoMatch({ view }: MemoryNoMatchProps) {
  const { tab, filter, inScope, update, clear } = view
  const other = tab === 'retired' ? 'active' : 'retired'
  const elsewhere =
    tab === 'activity' ? 0 : inScope[other].filter((note) => isShown(note, filter)).length

  return (
    <NoMatches
      noun={tab === 'activity' ? 'change' : 'note'}
      query={filter.query}
      isFiltered={filter.kinds.length > 0}
      description={
        elsewhere > 0
          ? `Nothing here, but ${countOf(elsewhere, 'note')} under ${TAB_LABEL[other]} ${elsewhere === 1 ? 'matches' : 'match'}.`
          : undefined
      }
      onClear={clear}
      action={
        elsewhere > 0 && (
          <Button
            size="sm"
            onClick={() => update({ tab: other === 'retired' ? 'retired' : undefined })}
          >
            Look in {TAB_LABEL[other]}
          </Button>
        )
      }
    />
  )
}
