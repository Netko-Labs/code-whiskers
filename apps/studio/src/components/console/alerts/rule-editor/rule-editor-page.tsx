import { ErrorState, NotFound } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { useMinute } from '@/shared/format-date'
import { useTabName } from '../../console-topbar'
import { ConnectGithub } from '../../shared/connect-github'
import { type RuleEditorPageProps, useRuleSource } from './lib'
import { RuleEditor } from './rule-editor'
import { RuleEditorSkeleton } from './rule-editor-skeleton'

/** Loads the rule (or the template) before there is an editor for it. */
export function RuleEditorPage({ ruleId, template }: RuleEditorPageProps) {
  const source = useRuleSource(ruleId, template)
  useTabName(source.status === 'ready' ? source.rule?.name : undefined)
  useMinute()

  if (source.status === 'ready') {
    return (
      <RuleEditor key={ruleId ?? template ?? 'new'} initial={source.initial} rule={source.rule} />
    )
  }
  if (source.status === 'missing') {
    return (
      <NotFound
        noun="Rule"
        description="It was deleted, or it belongs to an organization you are not in."
        back={{ to: '/console/alerts', label: 'All rules' }}
      />
    )
  }
  if (source.status === 'error') {
    const title = ruleId ? 'The rule did not load' : 'Your organizations did not load'
    return <ErrorState isPageTitle title={title} onRetry={source.retry} />
  }
  return (
    <Page className="@container">
      <h1 className="sr-only">{ruleId ? 'Rule' : 'New rule'}</h1>
      {source.status === 'loading' ? (
        <RuleEditorSkeleton isNew={!ruleId} />
      ) : (
        <ConnectGithub subject="Alert rules" />
      )}
    </Page>
  )
}
