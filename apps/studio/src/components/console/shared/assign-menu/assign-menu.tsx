import { Button } from '@code-whiskers/ui/components/button'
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
import { PersonAvatar } from '../console-ui'
import {
  type AssignMenuProps,
  assigneeAriaLabel,
  assigneeText,
  MENU_NOTES,
  useAssignChoices,
} from './lib'

/** Opens on its own, or from a parent that also binds a shortcut to it. Typing a name jumps to it. */
export function AssignMenu({
  assigneeUserId,
  isDisabled = false,
  canUnassign = assigneeUserId !== null,
  onAssign,
  isOpen,
  onOpenChange,
  align = 'end',
  trigger,
}: AssignMenuProps) {
  const { people, viewerId, state, retry } = useAssignChoices()
  const assignee = people.find((member) => member.id === assigneeUserId)

  return (
    <DropdownMenu open={isOpen} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        render={trigger ?? <Button variant="outline" size="sm" disabled={isDisabled} />}
      >
        {trigger?.props.children ?? (
          <>
            {assignee && (
              <PersonAvatar
                name={assignee.name}
                image={assignee.image}
                className="size-4 text-[7px]"
              />
            )}
            <span aria-hidden className="max-w-32 truncate">
              {assigneeText(assignee, assigneeUserId)}
            </span>
            <span className="sr-only">{assigneeAriaLabel(assignee, assigneeUserId)}</span>
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} sideOffset={6} className="max-h-80 w-auto min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{MENU_NOTES[state]}</DropdownMenuLabel>
          {state === 'failed' && (
            <DropdownMenuItem closeOnClick={false} onClick={retry}>
              Try again
            </DropdownMenuItem>
          )}
          <DropdownMenuRadioGroup value={assigneeUserId ?? ''}>
            {people.map((member) => (
              <DropdownMenuRadioItem
                key={member.id}
                value={member.id}
                closeOnClick
                onClick={() => onAssign(member)}
              >
                <PersonAvatar
                  name={member.name}
                  image={member.image}
                  className="size-5 text-[8px]"
                />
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
