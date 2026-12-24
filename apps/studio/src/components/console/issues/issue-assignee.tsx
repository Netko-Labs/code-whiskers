import { PersonAvatar } from '../shared/console-ui'
import type { IssueAssigneeProps } from './lib'

export function IssueAssignee({ assignee, className }: IssueAssigneeProps) {
  if (!assignee) return null

  return (
    <span title={assignee.name} className="flex">
      <PersonAvatar name={assignee.name} image={assignee.image} className={className} />
      <span className="sr-only">assigned to {assignee.name}</span>
    </span>
  )
}
