import { Button } from '@code-whiskers/ui/components/button'
import { ButtonGroup } from '@code-whiskers/ui/components/button-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { IconArrowBackUp, IconChevronDown } from '@tabler/icons-react'
import { useRef } from 'react'
import { ButtonKey, Shortcut, ShortcutButton } from '@/components/shared/kbd'
import { useFocusAround } from '@/shared/dom-events'
import { RowMenuDelete } from '../../shared/row-menu'
import type { IssueDecisionProps } from '../lib'

export function IssueReopen({ actions, onDelete }: IssueDecisionProps) {
  const buttons = useRef<HTMLDivElement>(null)
  const leaveFocusAround = useFocusAround()
  const reopen = () => {
    leaveFocusAround(buttons.current)
    actions.reopen()
  }

  return (
    <ButtonGroup ref={buttons}>
      <ShortcutButton size="sm" aria-keyshortcuts="e" onClick={reopen}>
        <IconArrowBackUp stroke={1.75} />
        Reopen
        <ButtonKey name="e" isOnFill />
      </ShortcutButton>
      {onDelete && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                size="icon-sm"
                aria-label="More actions"
                className="border-l-primary-foreground/20"
              />
            }
          >
            <IconChevronDown stroke={1.75} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={6} className="w-auto min-w-56">
            <DropdownMenuItem onClick={reopen}>
              Reopen
              <Shortcut keys={['e']} className="ml-auto" />
            </DropdownMenuItem>
            <RowMenuDelete onClick={onDelete}>Delete issue</RowMenuDelete>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </ButtonGroup>
  )
}
