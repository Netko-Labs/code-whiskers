import { ErrorState, NotFound } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { useMinute } from '@/shared/format-date'
import { useTabName } from '../../console-topbar'
import { ConnectGithub } from '../../shared/connect-github'
import { OwnedElsewhere } from '../../shared/scope-empty'
import { type RuleEditorPageProps, useRuleSource } from './lib'
import { RuleEditor } from './rule-editor'
import { RuleEditorSkeleton } from './rule-editor-skeleton'

/** Loads the rule (or what a new one starts from) before there is an editor for it. */
export function RuleEditorPage({ ruleId, start = {} }: RuleEditorPageProps) {
  const source = useRuleSource(ruleId, start)
  useTabName(source.status === 'ready' ? source.rule?.name : undefined)
  useMinute()

  if (source.status === 'ready') {
    return (
      <RuleEditor
        key={ruleId ?? `${start.template} ${start.project}`}
        initial={source.initial}
        rule={source.rule}
      />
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
    const title = `${source.missing} did not load`
    return <ErrorState isPageTitle title={title} onRetry={source.retry} />
  }
  return (
    <Page className="@container">
      <h1 className="sr-only">{ruleId ? 'Rule' : 'New rule'}</h1>
      {source.status === 'elsewhere' ? (
        <OwnedElsewhere subject="Alert rules" owner={source.owner} scope={source.scope} />
      ) : source.status === 'loading' ? (
        <RuleEditorSkeleton isNew={!ruleId} />
      ) : (
        <ConnectGithub subject="Alert rules" />
      )}
    </Page>
  )
}
