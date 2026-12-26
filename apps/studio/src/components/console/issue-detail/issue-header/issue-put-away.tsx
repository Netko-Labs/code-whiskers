import { Button } from '@code-whiskers/ui/components/button'
import { ButtonGroup } from '@code-whiskers/ui/components/button-group'
import { IconArchive, IconChevronDown, IconClock } from '@tabler/icons-react'
import { useRef } from 'react'
import { ButtonKey, ShortcutButton } from '@/components/shared/kbd'
import type { ResolveMode } from '@/integrations/studio-api'
import { useFocusAround } from '@/shared/dom-events'
import type { ArchiveChoice } from '../../shared/issue-lifecycle'
import { IssueArchiveMenu, IssueResolveMenu, IssueSnoozeMenu } from '../../shared/issue-ui'
import { RowMenuDelete } from '../../shared/row-menu'
import type { IssueDecisionProps } from '../lib'

const LABEL = '@max-2xl:sr-only'

export function IssuePutAway({ actions, onDelete }: IssueDecisionProps) {
  const buttons = useRef<HTMLDivElement>(null)
  const leaveFocusAround = useFocusAround()
  const archive = (choice: ArchiveChoice) => {
    leaveFocusAround(buttons.current)
    actions.archive(choice)
  }
  const resolve = (mode: ResolveMode) => {
    leaveFocusAround(buttons.current)
    actions.resolve(mode)
  }

  return (
    <>
      <IssueSnoozeMenu
        {...actions.menuProps('snooze')}
        align="start"
        onSelect={archive}
        trigger={
          <ShortcutButton variant="outline" size="sm" title="Snooze" aria-keyshortcuts="s">
            <IconClock stroke={1.75} />
            <span className={LABEL}>Snooze</span>
            <ButtonKey name="s" />
          </ShortcutButton>
        }
      />
      <IssueArchiveMenu
        {...actions.menuProps('archive')}
        align="start"
        onSelect={archive}
        trigger={
          <ShortcutButton variant="outline" size="sm" title="Archive" aria-keyshortcuts="a">
            <IconArchive stroke={1.75} />
            <span className={LABEL}>Archive</span>
            <ButtonKey name="a" />
          </ShortcutButton>
        }
      />
      <ButtonGroup ref={buttons}>
        <ShortcutButton size="sm" aria-keyshortcuts="e" onClick={() => resolve('now')}>
          Resolve
          <ButtonKey name="e" isOnFill />
        </ShortcutButton>
        <IssueResolveMenu
          onSelect={resolve}
          trigger={
            <Button
              size="icon-sm"
              aria-label={onDelete ? 'More actions' : 'More ways to resolve'}
              className="border-l-primary-foreground/20"
            >
              <IconChevronDown stroke={1.75} />
            </Button>
          }
        >
          {onDelete && <RowMenuDelete onClick={onDelete}>Delete issue</RowMenuDelete>}
        </IssueResolveMenu>
      </ButtonGroup>
    </>
  )
}
