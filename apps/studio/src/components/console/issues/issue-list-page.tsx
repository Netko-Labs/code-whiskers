import { Page } from '@/components/shared/page'
import { ScopeOnlyToolbar } from '../shared/scope-gate'
import { IssueBulkBar } from './issue-bulk-bar'
import { IssueListBody } from './issue-list-body'
import { IssueListChips } from './issue-list-chips'
import { IssueListHeader } from './issue-list-header'
import { IssueListToolbar } from './issue-list-toolbar'
import { IssueListTopbar } from './issue-list-topbar'
import { type IssueListPageProps, useIssueList, useIssueSearch, useIssueSelection } from './lib'

/** Issues and Regressions: one list, one of them with a state already picked. */
export function IssueListPage({ kind, search }: IssueListPageProps) {
  const list = useIssueList({ kind, search })
  const selection = useIssueSelection(list.rows)
  const update = useIssueSearch({ kind, search })
  const selected = list.rows.filter((issue) => selection.ids.has(issue.id))

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <IssueListTopbar kind={kind} search={search} list={list} selection={selection} />
      <Page>
        {list.isUnused ? (
          <ScopeOnlyToolbar />
        ) : (
          <div className="@container/list sticky top-0 z-10 shrink-0 bg-background/90 backdrop-blur-sm max-md:static">
            <IssueListToolbar kind={kind} search={search} update={update} />
            <IssueListChips search={search} update={update} />
            {(list.view === 'rows' || list.view === 'loading') && (
              <IssueListHeader
                sort={list.params.sort}
                selectedCount={selected.length}
                rowCount={list.rows.length}
                onToggleAll={selection.toggleAll}
              />
            )}
          </div>
        )}
        <IssueListBody
          kind={kind}
          search={search}
          update={update}
          list={list}
          selection={selection}
        />
      </Page>
      {selected.length > 0 && <IssueBulkBar issues={selected} list={list} selection={selection} />}
    </div>
  )
}
