import { IconArrowRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { DataList, DataRow, DataRowLead } from '@/components/shared/data-list'
import { EmptyState } from '@/components/shared/empty-state'
import { StateRing } from '@/components/shared/status'
import { conditionText, RULE_TEMPLATES } from '../shared/rule-copy'
import type { RuleTemplateRowProps } from './lib'

function RuleTemplateRow({ template }: RuleTemplateRowProps) {
  const condition = conditionText({ ...template, projectIds: [], minLevel: null, release: null })
  return (
    <DataRow
      density="auto"
      render={<Link to="/console/alerts/new" search={{ template: template.key }} />}
    >
      <DataRowLead>
        <StateRing state="dashed" />
      </DataRowLead>
      <span className="min-w-0 flex-1 text-pretty">
        <span className="text-muted-foreground">When </span>
        <span className="font-medium">{condition}</span>
      </span>
      <IconArrowRight
        className="mt-0.75 size-3.5 shrink-0 text-faint transition-colors group-hover/row:text-foreground"
        stroke={1.75}
      />
    </DataRow>
  )
}

/** The empty list is a starting point: each sentence opens the editor filled in, nothing armed. */
export function RuleTemplates() {
  return (
    <EmptyState
      title="Nobody is told anything yet"
      description="An alert tells a channel when something breaks. Start from one of these and change it before it is saved."
    >
      <div className="w-full max-w-[560px] overflow-hidden rounded-xl border border-border text-left">
        <DataList label="Rules to start from" className="border-b-0">
          {RULE_TEMPLATES.map((template) => (
            <RuleTemplateRow key={template.key} template={template} />
          ))}
        </DataList>
      </div>
    </EmptyState>
  )
}
