import { IconArrowBackUp, IconClock } from '@tabler/icons-react'
import { ButtonKey, ShortcutButton } from '@/components/shared/kbd'
import { AssignMenu } from '../../shared/assign-menu'
import { IssueSnoozeMenu } from '../../shared/issue-ui'
import { type DecisionButtonsProps, useDetailActions, useDetailKeys } from '../lib'

/** What can still be decided. One that was put away offers the way back instead. */
export function DecisionButtons({ entry, target, isPending }: DecisionButtonsProps) {
  const actions = useDetailActions(entry, target)
  const menuProps = useDetailKeys({ entry, actions, isPending })
  const { done, snoozedUntil, assigneeUserId } = entry.status

  if (done) {
    return (
      <ShortcutButton size="sm" aria-keyshortcuts="e" onClick={actions.putBack}>
        <IconArrowBackUp stroke={1.75} />
        Move back
        <ButtonKey name="e" isOnFill />
      </ShortcutButton>
    )
  }
  return (
    <>
      <AssignMenu
        {...menuProps('assign')}
        assigneeUserId={assigneeUserId}
        onAssign={actions.assignTo}
        shortcut="i"
        trigger={<ShortcutButton variant="outline" size="sm" aria-keyshortcuts="i" />}
      />
      {snoozedUntil ? (
        <ShortcutButton variant="outline" size="sm" aria-keyshortcuts="s" onClick={actions.putBack}>
          Unsnooze
          <ButtonKey name="s" />
        </ShortcutButton>
      ) : (
        <IssueSnoozeMenu
          {...menuProps('snooze')}
          align="start"
          onSelect={(choice) => choice.kind === 'for' && actions.snooze(choice.ms)}
          trigger={
            <ShortcutButton variant="outline" size="sm" aria-keyshortcuts="s">
              <IconClock stroke={1.75} />
              Snooze
              <ButtonKey name="s" />
            </ShortcutButton>
          }
        />
      )}
      <ShortcutButton size="sm" aria-keyshortcuts="e" onClick={actions.done}>
        Done
        <ButtonKey name="e" isOnFill />
      </ShortcutButton>
    </>
  )
}
