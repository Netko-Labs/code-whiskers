import type { Member } from '@/integrations/studio-api'
import { formatAge } from '@/shared/format-date'
import { SESSION_RENEWAL_MS } from './constants'
import type { MemberPresence } from './types'

/** You first, then everyone else by name. */
export function sortMembers(members: Member[], viewerId: string | undefined): Member[] {
  return [...members].sort((a, b) => {
    if (a.id === viewerId) return -1
    if (b.id === viewerId) return 1
    return a.name.localeCompare(b.name)
  })
}

/**
 * `lastActiveAt` is read off live sessions: without one nobody is signed in as them, and one renewed
 * within a day may be in use right now.
 */
export function presenceOf(
  { lastActiveAt }: Pick<Member, 'lastActiveAt'>,
  now: Date = new Date(),
): MemberPresence {
  if (!lastActiveAt) return { state: 'dashed', text: 'Signed out' }
  const isRecent = now.getTime() - lastActiveAt.getTime() < SESSION_RENEWAL_MS
  return {
    state: 'closed',
    text: isRecent ? 'Active in the last day' : `Active ${formatAge(lastActiveAt, now)} ago`,
  }
}

export function filterMembers(members: Member[], query: string): Member[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return members
  return members.filter((member) =>
    [member.name, member.githubLogin ?? '', ...member.organizations].some((value) =>
      value.toLowerCase().includes(needle),
    ),
  )
}
