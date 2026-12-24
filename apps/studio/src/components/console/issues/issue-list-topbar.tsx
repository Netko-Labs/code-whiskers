import { Button } from '@code-whiskers/ui/components/button'
import { IconListCheck } from '@tabler/icons-react'
import { formatInteger } from '@/components/shared/stats'
import { TopbarActions, TopbarMeta } from '../console-topbar'
import { SaveViewButton } from '../shared/saved-view'
import {
  type IssueListTopbarProps,
  parseSavedParams,
  suggestedViewName,
  toSavedParams,
} from './lib'

/** How many this view holds and what can be done with it. "Select" is for screens without hover. */
export function IssueListTopbar({ kind, search, list, selection }: IssueListTopbarProps) {
  const hasRows = list.view === 'rows'

  return (
    <>
      {hasRows && <TopbarMeta>{formatInteger(list.total)}</TopbarMeta>}
      <TopbarActions>
        {hasRows && (
          <Button
            size="icon-sm"
            variant="outline"
            aria-label="Select issues"
            aria-pressed={selection.isSelecting}
            onClick={selection.isSelecting ? selection.clear : selection.startSelecting}
            className="hidden [@media(hover:none)]:inline-flex"
          >
            <IconListCheck stroke={1.75} />
          </Button>
        )}
        {!list.isUnused && (
          <SaveViewButton
            section="issues"
            params={toSavedParams({ kind, search })}
            read={(params) => toSavedParams(parseSavedParams(params))}
            suggestion={suggestedViewName({ kind, search })}
          />
        )}
      </TopbarActions>
    </>
  )
}
