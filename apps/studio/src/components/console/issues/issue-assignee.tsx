import { PersonAvatar } from '../shared/console-ui'
import type { IssueAssigneeProps } from './lib'

export function IssueAssignee({ assignee, size }: IssueAssigneeProps) {
  if (!assignee) return null

  return (
    <span title={assignee.name} className="flex">
      <PersonAvatar name={assignee.name} image={assignee.image} size={size} />
      <span className="sr-only">assigned to {assignee.name}</span>
    </span>
  )
}
