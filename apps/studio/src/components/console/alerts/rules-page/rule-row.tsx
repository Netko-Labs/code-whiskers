import { Switch } from '@code-whiskers/ui/components/switch'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, ROW_CONTROL, ROW_LINK } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { FACT_DOT } from '@/shared/facts'
import { alertRing } from '../../shared/ring-state'
import { ruleSentence } from '../shared/rule-copy'
import { RuleOutcome } from '../shared/rule-outcome'
import { RuleSentence } from '../shared/rule-sentence'
import type { RuleRowProps } from './lib'

/** The switch sits beside the row link, never inside it: one interactive element per target. */
export function RuleRow({ entry, isOwnerShown, onMutedChange }: RuleRowProps) {
  const { rule, names, environmentNote } = entry
  const isMuted = rule.state === 'muted'

  return (
    <DataRow density="auto">
      <DataRowLead>
        <StateRing {...alertRing(rule)} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col">
        <Link to="/console/alerts/$ruleId" params={{ ruleId: rule.id }} className={ROW_LINK}>
          <RuleSentence
            parts={ruleSentence(rule, names)}
            isQuiet={isMuted}
            className="block text-pretty"
          />
        </Link>
        <span className="text-pretty text-2xs text-muted-foreground">
          <bdi>{rule.name}</bdi>
          {isOwnerShown && `${FACT_DOT}${rule.organization}`}
        </span>
        {environmentNote && (
          <span className="wrap-anywhere text-pretty text-2xs text-severity-warning-ink">
            {environmentNote}
          </span>
        )}
        <RuleOutcome rule={rule} className="@min-2xl/list:hidden" />
      </span>
      <RuleOutcome
        rule={rule}
        className="hidden shrink-0 self-center pl-4 text-right @min-2xl/list:block"
      />
      <Switch
        size="sm"
        checked={!isMuted}
        onCheckedChange={(isArmed) => onMutedChange(!isArmed)}
        aria-label={`Arm ${rule.name}`}
        className={cn(ROW_CONTROL, 'self-center')}
      />
    </DataRow>
  )
}
