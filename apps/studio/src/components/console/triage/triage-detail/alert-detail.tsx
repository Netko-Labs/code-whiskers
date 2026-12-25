import { Button } from '@code-whiskers/ui/components/button'
import { ButtonKey } from '@/components/shared/kbd'
import { Page } from '@/components/shared/page'
import { formatAgo } from '@/shared/format-date'
import { ruleSentence } from '../../alerts/shared/rule-copy'
import { RuleHistory } from '../../alerts/shared/rule-history'
import { useRuleNames } from '../../alerts/shared/rule-names'
import { RuleSentence } from '../../alerts/shared/rule-sentence'
import { type AlertDetailProps, useAlertMute } from '../lib'
import { PaneHeader } from './pane-header'

/** A firing rule: what it watches, what it sent, and the one way to quiet it from here. */
export function AlertDetail({ entry, rule }: AlertDetailProps) {
  const mute = useAlertMute(rule)
  const names = useRuleNames().namesOf(rule)

  return (
    <Page className="@container">
      <PaneHeader
        entry={entry}
        description={<RuleSentence parts={ruleSentence(rule, names)} />}
        meta={
          <>
            <span>{rule.organization}</span>
            {rule.lastFiredAt && <span>last fired {formatAgo(rule.lastFiredAt)}</span>}
          </>
        }
        actions={
          <Button size="sm" aria-keyshortcuts="e" onClick={mute}>
            Mute
            <ButtonKey name="e" isOnFill />
          </Button>
        }
      />
      <div className="px-gutter pt-2 pb-10">
        <RuleHistory ruleId={rule.id} />
      </div>
    </Page>
  )
}
