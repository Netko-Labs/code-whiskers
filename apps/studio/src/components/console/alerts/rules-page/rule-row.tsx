import { Switch } from '@code-whiskers/ui/components/switch'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { alertRing } from '../../shared/ring-state'
import { ROW_LINK } from '../shared/row-link'
import { ruleSentence } from '../shared/rule-copy'
import { RuleOutcome } from '../shared/rule-outcome'
import { RuleSentence } from '../shared/rule-sentence'
import type { RuleRowProps } from './lib'

/** The switch sits beside the row link, never inside it: one interactive element per target. */
export function RuleRow({ entry, isOwnerShown, onMutedChange }: RuleRowProps) {
  const { rule, names } = entry
  const isMuted = rule.state === 'muted'

  return (
    <DataRow density="auto" className="py-2.5">
      <DataRowLead className="h-5 self-start">
        <StateRing {...alertRing(rule)} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link to="/console/alerts/$ruleId" params={{ ruleId: rule.id }} {...ROW_LINK}>
          <RuleSentence
            parts={ruleSentence(rule, names)}
            isQuiet={isMuted}
            className="block text-pretty"
          />
        </Link>
        <span className="truncate text-2xs text-muted-foreground">
          {rule.name}
          {isOwnerShown && ` · ${rule.organization}`}
        </span>
        <RuleOutcome rule={rule} className="@min-2xl/list:hidden" />
      </span>
      <RuleOutcome rule={rule} className="hidden shrink-0 pl-4 text-right @min-2xl/list:block" />
      <Switch
        size="sm"
        checked={!isMuted}
        onCheckedChange={(isArmed) => onMutedChange(!isArmed)}
        aria-label={`Arm ${rule.name}`}
        className="relative z-10"
      />
    </DataRow>
  )
}
