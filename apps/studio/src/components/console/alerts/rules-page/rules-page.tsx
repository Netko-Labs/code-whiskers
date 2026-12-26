import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { DataList, DataListFooter, DataListSkeleton } from '@/components/shared/data-list'
import { ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { useMinute } from '@/shared/format-date'
import { NewLabel, TopbarActions } from '../../console-topbar'
import { ConnectGithub } from '../../shared/connect-github'
import { EmptyInScope } from '../../shared/scope-gate'
import { AlertsToolbar } from '../shared/alerts-toolbar'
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

function NewRuleLink() {
  return (
    <TopbarActions>
      <Link to="/console/alerts/new" className={buttonVariants({ size: 'sm' })}>
        <NewLabel thing="rule" />
      </Link>
    </TopbarActions>
  )
}

/** Every rule as the sentence it is, with whether its last alert reached anyone. */
function RuleList() {
  const model = useRuleList()
  const setMuted = useRuleMute()
  useMinute()

  if (model.isLoading) {
    return (
      <>
        {!model.isForeign && <NewRuleLink />}
        <DataListSkeleton rows={5} density="auto" />
      </>
    )
  }
  if (model.failed) {
    return <ErrorState title={`${model.failed} did not load`} onRetry={model.retry} />
  }
  if (!model.isForeign && !model.hasInstallation) return <ConnectGithub subject="Alert rules" />
  if (model.entries.length === 0) {
    return (
      <>
        {!model.isForeign && !model.isFirstRun && <NewRuleLink />}
        <EmptyInScope
          subject="Alert rules"
          title={`No rule watches ${model.scope.label}`}
          description="When something breaks there, nobody is told."
          firstRun={model.isFirstRun && <RuleTemplates />}
        />
      </>
    )
  }

  return (
    <>
      {!model.isForeign && <NewRuleLink />}
      {!model.isForeign && <RulesNotice model={model} />}
      <DataList label="Alert rules">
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
        <DataListFooter>
          Checked every minute. A resolved issue that comes back is told at once.
        </DataListFooter>
      )}
    </>
  )
}
