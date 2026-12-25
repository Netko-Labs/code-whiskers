import { Button } from '@code-whiskers/ui/components/button'
import { ButtonGroup } from '@code-whiskers/ui/components/button-group'
import { IconArchive, IconArrowBackUp, IconChevronDown, IconClock } from '@tabler/icons-react'
import { ButtonKey } from '@/components/shared/kbd'
import { IssueArchiveMenu, IssueResolveMenu, IssueSnoozeMenu } from '../../shared/issue-ui'
import { type IssueActionsProps, useIssueActions } from '../lib'
import { IssueAssign } from './issue-assign'

const LABEL = '@max-2xl:sr-only'

/** What can still be done to it: an issue that was put away offers the way back instead. */
export function IssueActions({ issue }: IssueActionsProps) {
  const actions = useIssueActions(issue)

  if (issue.status !== 'unresolved') {
    return (
      <>
        <IssueAssign actions={actions} />
        <Button size="sm" aria-keyshortcuts="e" onClick={actions.reopen}>
          <IconArrowBackUp stroke={1.75} />
          Reopen
          <ButtonKey name="e" isOnFill />
        </Button>
      </>
    )
  }
  return (
    <>
      <IssueAssign actions={actions} />
      <IssueSnoozeMenu
        {...actions.menuProps('snooze')}
        align="start"
        onSelect={actions.archive}
        trigger={
          <Button variant="outline" size="sm" title="Snooze" aria-keyshortcuts="s">
            <IconClock stroke={1.75} />
            <span className={LABEL}>Snooze</span>
            <ButtonKey name="s" />
          </Button>
        }
      />
      <IssueArchiveMenu
        {...actions.menuProps('archive')}
        align="start"
        onSelect={actions.archive}
        trigger={
          <Button variant="outline" size="sm" title="Archive" aria-keyshortcuts="a">
            <IconArchive stroke={1.75} />
            <span className={LABEL}>Archive</span>
            <ButtonKey name="a" />
          </Button>
        }
      />
      <ButtonGroup>
        <Button size="sm" aria-keyshortcuts="e" onClick={() => actions.resolve('now')}>
          Resolve
          <ButtonKey name="e" isOnFill />
        </Button>
        <IssueResolveMenu
          onSelect={actions.resolve}
          trigger={
            <Button
              size="icon-sm"
              aria-label="More ways to resolve"
              className="border-l-primary-foreground/20"
            >
              <IconChevronDown stroke={1.75} />
            </Button>
          }
        />
      </ButtonGroup>
    </>
  )
}
