import { Button } from '@code-whiskers/ui/components/button'
import { useState } from 'react'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { formatInteger } from '@/components/shared/stats'
import { ToolbarSearch } from '@/components/shared/toolbar'
import { TopbarMeta } from '../../console-topbar'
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
        title="The members did not load"
        description="Studio did not answer. Nobody lost access."
        onRetry={retry}
      />
    )
  }
  if (members.length === 0) return <MembersEmpty />

  return (
    <div className="flex flex-col gap-4">
      <TopbarMeta>{formatInteger(members.length)}</TopbarMeta>
      {members.length > MEMBER_SEARCH_FROM && (
        <ToolbarSearch value={query} onValueChange={setQuery} placeholder="Find a person…" />
      )}
      {shown.length === 0 ? (
        <EmptyState
          size="inline"
          expression="sleeping"
          title={`Nobody matches “${query.trim()}”`}
          action={
            <Button size="sm" variant="outline" onClick={() => setQuery('')}>
              Show everyone
            </Button>
          }
        />
      ) : (
        <ul
          aria-label="Members"
          className="m-0 flex list-none flex-col border-rule-soft border-y p-0"
        >
          {shown.map((member) => (
            <MemberRow key={member.id} member={member} isViewer={member.id === viewerId} />
          ))}
        </ul>
      )}
    </div>
  )
}
