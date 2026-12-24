import { buttonVariants } from '@code-whiskers/ui/components/button'
import { IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { DataList } from '@/components/shared/data-list'
import { ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { TopbarActions } from '../../console-topbar'
import { AlertListSkeleton } from '../shared/alert-list-skeleton'
import { AlertsToolbar } from '../shared/alerts-toolbar'
import { ConnectGithub } from '../shared/connect-github'
import { useRuleMute } from '../shared/rule-mute'
import { useRuleList } from './lib'
import { RuleRow } from './rule-row'
import { RuleTemplates } from './rule-templates'
import { RulesNotice } from './rules-notice'

export function RulesPage() {
  return (
    <Page>
      <AlertsToolbar tab="rules" />
      <RuleList />
    </Page>
  )
}

/** Every rule as the sentence it is, with whether its last alert reached anyone. */
function RuleList() {
  const model = useRuleList()
  const setMuted = useRuleMute()

  if (model.isLoading) return <AlertListSkeleton rows={5} />
  if (model.isError) return <ErrorState onRetry={model.retry} />
  if (!model.hasInstallation) return <ConnectGithub subject="Alert rules" />
  if (model.entries.length === 0) return <RuleTemplates />

  return (
    <>
      <TopbarActions>
        <Link to="/console/alerts/new" className={buttonVariants({ size: 'sm' })}>
          <IconPlus stroke={1.75} />
          New rule
        </Link>
      </TopbarActions>
      <RulesNotice model={model} />
      <DataList label="Alert rules" isDivided>
        {model.entries.map((entry) => (
          <RuleRow
            key={entry.rule.id}
            entry={entry}
            isOwnerShown={model.isOwnerShown}
            onMutedChange={(isMuted) => setMuted(entry.rule, isMuted)}
          />
        ))}
      </DataList>
      {model.isWorkerReached && (
        <p className="m-0 px-gutter py-4 text-2xs text-faint">
          Checked every minute. A resolved issue that comes back is told at once.
        </p>
      )}
    </>
  )
}
