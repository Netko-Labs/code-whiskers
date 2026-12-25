import { DataRow } from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { StateRing } from '@/components/shared/status'
import { severityTone } from '../../../shared/ring-state'
import { FindingBody } from './finding-body'
import { FindingDecision } from './finding-decision'
import { FindingFacts } from './finding-facts'
import type { FindingCardProps } from './lib'

/** A row that is always open: a finding that holds the merge, with all it takes to settle it. */
export function FindingCard({ entry, slug, onToggle }: FindingCardProps) {
  const { title, severity } = entry.finding

  return (
    <DataRow density="auto" className="hover:bg-transparent">
      <div className="flex min-w-0 flex-1 gap-3 border-rule-soft border-t pt-4">
        <StateRing state="open" tone={severityTone(severity)} className="mt-0.5" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h4 className="m-0 text-pretty font-semibold text-ui leading-5">
                <CodeText>{title}</CodeText>
              </h4>
              <FindingFacts entry={entry} slug={slug} />
            </div>
            <FindingDecision entry={entry} onToggle={onToggle} />
          </div>
          <FindingBody entry={entry} />
        </div>
      </div>
    </DataRow>
  )
}
