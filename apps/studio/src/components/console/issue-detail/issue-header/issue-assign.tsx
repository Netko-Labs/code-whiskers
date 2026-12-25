import { Button } from '@code-whiskers/ui/components/button'
import { IconRefresh } from '@tabler/icons-react'
import { AssignMenu } from '../../shared/assign-menu'
import type { IssueAssignProps } from '../lib'

/** Who has it. When that did not load it says so: a plain "Assign" would claim that nobody has. */
export function IssueAssign({ actions }: IssueAssignProps) {
  if (actions.assigneeStatus === 'failed') {
    return (
      <Button variant="outline" size="sm" title="Try again" onClick={actions.retryAssignee}>
        <IconRefresh stroke={1.75} />
        <span>
          Assignee<span className="@max-2xl:sr-only"> did not load</span>
        </span>
      </Button>
    )
  }
  return (
    <AssignMenu
      {...actions.menuProps('assign')}
      assigneeUserId={actions.assigneeUserId}
      onAssign={actions.assign}
      trigger={
        <Button
          variant="outline"
          size="sm"
          title="Assign · I"
          aria-keyshortcuts="i"
          disabled={actions.assigneeStatus !== 'ready'}
          className="min-w-0 max-w-max grow basis-20"
        />
      }
    />
  )
}
