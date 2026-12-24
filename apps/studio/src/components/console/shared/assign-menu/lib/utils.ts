import type { Member } from '@/integrations/studio-api'

/** Members load after the triage record, so a known assignee may not have a name yet. */
export function assigneeText(assignee: Member | undefined, assigneeUserId: string | null): string {
  return assignee?.name ?? (assigneeUserId ? 'Assigned' : 'Assign')
}

export function assigneeAriaLabel(
  assignee: Member | undefined,
  assigneeUserId: string | null,
): string {
  if (!assigneeUserId) return 'Assign'
  return `Assigned to ${assignee?.name ?? 'a teammate'} — change assignee`
}

/** Taking it yourself is the common case, so you come before everyone else. */
export function viewerFirst(members: Member[], viewerId: string | undefined): Member[] {
  const isViewer = (member: Member) => member.id === viewerId
  return [...members.filter(isViewer), ...members.filter((member) => !isViewer(member))]
}
