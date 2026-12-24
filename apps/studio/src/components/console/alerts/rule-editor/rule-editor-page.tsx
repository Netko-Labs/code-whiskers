import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { useTabName } from '../../console-topbar'
import { ConnectGithub } from '../shared/connect-github'
import { type RuleEditorPageProps, useRuleSource } from './lib'
import { RuleEditor } from './rule-editor'
import { RuleEditorSkeleton } from './rule-editor-skeleton'

/** Loads the rule (or the template) before there is an editor for it. */
export function RuleEditorPage({ ruleId, template }: RuleEditorPageProps) {
  const source = useRuleSource(ruleId, template)
  useTabName(source.status === 'ready' ? source.rule?.name : undefined)

  if (source.status === 'ready') {
    return (
      <RuleEditor key={ruleId ?? template ?? 'new'} initial={source.initial} rule={source.rule} />
    )
  }
  return (
    <Page>
      <h1 className="sr-only">{ruleId ? 'Rule' : 'New rule'}</h1>
      {source.status === 'loading' && <RuleEditorSkeleton isNew={!ruleId} />}
      {source.status === 'error' && <ErrorState onRetry={source.retry} />}
      {source.status === 'unconnected' && <ConnectGithub subject="Alert rules" />}
      {source.status === 'missing' && (
        <EmptyState
          expression="confused"
          title="There is no such rule"
          description="It was deleted, or it belongs to an organization you are not in."
          action={
            <Link to="/console/alerts" className={buttonVariants({ size: 'sm' })}>
              See all rules
            </Link>
          }
        />
      )}
    </Page>
  )
}
