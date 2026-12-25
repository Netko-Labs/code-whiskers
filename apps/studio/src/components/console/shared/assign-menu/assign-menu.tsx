import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { useRetryState } from '@/components/shared/empty-state'
import { ButtonKey } from '@/components/shared/kbd'
import { PersonAvatar } from '../console-ui'
import {
  type AssignMenuProps,
  assigneeAriaLabel,
  assigneeText,
  MENU_NOTES,
  useAssignChoices,
} from './lib'

/** Typing a name jumps to it. */
export function AssignMenu({
  assigneeUserId,
  canUnassign = assigneeUserId !== null,
  onAssign,
  triggerRef,
  sticky,
  shortcut,
  trigger,
}: AssignMenuProps) {
  const { people, viewerId, state, retry } = useAssignChoices()
  const { label: retryLabel } = useRetryState()
  const assignee = people.find((member) => member.id === assigneeUserId)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger ref={triggerRef} render={trigger}>
        {trigger.props.children ?? (
          <>
            {assignee && <PersonAvatar name={assignee.name} image={assignee.image} size="xs" />}
            <span aria-hidden className="max-w-32 truncate">
              {assigneeText(assignee, assigneeUserId)}
            </span>
            <span className="sr-only">{assigneeAriaLabel(assignee, assigneeUserId)}</span>
            {shortcut && <ButtonKey name={shortcut} />}
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        sticky={sticky}
        className="max-h-[min(--spacing(80),var(--available-height))] w-auto min-w-56"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>{MENU_NOTES[state]}</DropdownMenuLabel>
          {state === 'failed' && (
            <DropdownMenuItem closeOnClick={false} onClick={retry}>
              {retryLabel}
            </DropdownMenuItem>
          )}
          <DropdownMenuRadioGroup value={assigneeUserId ?? ''}>
            {people.map((member) => (
              <DropdownMenuRadioItem
                key={member.id}
                value={member.id}
                label={member.name}
                onClick={() => onAssign(member)}
              >
                <PersonAvatar name={member.name} image={member.image} size="sm" />
                <span className="truncate">{member.name}</span>
                {member.id === viewerId && (
                  <span className="text-2xs text-muted-foreground">you</span>
                )}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {canUnassign && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onAssign(null)}>Unassign</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
