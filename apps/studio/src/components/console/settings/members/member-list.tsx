import { useState } from 'react'
import { ErrorState, NoMatches } from '@/components/shared/empty-state'
import { formatInteger } from '@/components/shared/stats'
import { ToolbarSearch } from '@/components/shared/toolbar'
import { TopbarMeta } from '../../console-topbar'
import { SettingsRows } from '../../shared/settings-ui'
import { filterMembers, MEMBER_SEARCH_FROM, type MemberListProps } from './lib'
import { MemberRow } from './member-row'
import { MembersEmpty } from './members-empty'
import { MembersSkeleton } from './members-skeleton'

export function MemberList({ directory }: MemberListProps) {
  const [query, setQuery] = useState('')
  const { members, viewerId, isLoading, isError, retry } = directory
  const shown = filterMembers(members, query)

  if (isLoading) return <MembersSkeleton />
  if (isError) {
    return (
      <ErrorState
        title="Members did not load"
        description="The server did not answer. Nobody lost access."
        onRetry={retry}
      />
    )
  }
  if (members.length === 0) return <MembersEmpty />

  return (
    <div className="flex flex-col gap-4">
      {shown.length > 0 && <TopbarMeta>{formatInteger(shown.length)}</TopbarMeta>}
      {members.length > MEMBER_SEARCH_FROM && (
        <ToolbarSearch value={query} onValueChange={setQuery} placeholder="Name or GitHub login…" />
      )}
      {shown.length === 0 ? (
        <NoMatches noun="member" query={query} onClear={() => setQuery('')} />
      ) : (
        <div className="border-rule-soft border-t">
          <SettingsRows label="Members">
            {shown.map((member) => (
              <MemberRow key={member.id} member={member} isViewer={member.id === viewerId} />
            ))}
          </SettingsRows>
        </div>
      )}
    </div>
  )
}
