import { Button } from '@code-whiskers/ui/components/button'
import { IconArrowBackUp, IconClock } from '@tabler/icons-react'
import { ButtonKey } from '@/components/shared/kbd'
import { AssignMenu } from '../../shared/assign-menu'
import { IssueSnoozeMenu } from '../../shared/issue-ui'
import { type DecisionDetailProps, useDetailActions, useDetailKeys } from '../lib'

/** What can still be decided. One that was put away offers the way back instead. */
export function DecisionButtons({ entry, target }: DecisionDetailProps) {
  const actions = useDetailActions(entry, target)
  const menuProps = useDetailKeys({ entry, actions })
  const { done, snoozedUntil, assigneeUserId } = entry.status

  if (done) {
    return (
      <Button size="sm" aria-keyshortcuts="e" onClick={actions.putBack}>
        <IconArrowBackUp stroke={1.75} />
        Move back
        <ButtonKey name="e" isOnFill />
      </Button>
    )
  }
  return (
    <>
      <AssignMenu
        {...menuProps('assign')}
        assigneeUserId={assigneeUserId}
        onAssign={actions.assignTo}
        shortcut="i"
        trigger={<Button variant="outline" size="sm" aria-keyshortcuts="i" />}
      />
      {snoozedUntil ? (
        <Button variant="outline" size="sm" aria-keyshortcuts="s" onClick={actions.putBack}>
          Unsnooze
          <ButtonKey name="s" />
        </Button>
      ) : (
        <IssueSnoozeMenu
          {...menuProps('snooze')}
          align="start"
          onSelect={(choice) => choice.kind === 'for' && actions.snooze(choice.ms)}
          trigger={
            <Button variant="outline" size="sm" aria-keyshortcuts="s">
              <IconClock stroke={1.75} />
              Snooze
              <ButtonKey name="s" />
            </Button>
          }
        />
      )}
      <Button size="sm" aria-keyshortcuts="e" onClick={actions.done}>
        Done
        <ButtonKey name="e" isOnFill />
      </Button>
    </>
  )
}
