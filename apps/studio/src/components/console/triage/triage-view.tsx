import { useIsMobile } from '@code-whiskers/ui/hooks/use-mobile'
import { SplitView } from '@/components/shared/split-view'
import { IssueDetailSkeleton } from '../issue-detail'
import { TRIAGE_TITLES } from '../shared/console-data'
import { type TriageViewProps, useTriagePage } from './lib'
import { TriageDetail } from './triage-detail'
import { TriageList } from './triage-list'
import { TriageStepper } from './triage-stepper'
import { TriageToolbar } from './triage-toolbar'
import { TriageTopbar } from './triage-topbar'

/** What waits for a person on the left, the one that is open in full on the right. */
export function TriageView({ bucket, search }: TriageViewProps) {
  const page = useTriagePage({ bucket, search })
  const { model, selected, place, words, show, clear, isDetailOpen } = page
  const isMobile = useIsMobile()
  const open = { id: isDetailOpen ? selected?.item.id : undefined, place }
  const toolbar = <TriageToolbar model={model} words={words} show={show} />

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <TriageTopbar model={model} />
      {!isMobile && toolbar}
      <SplitView
        listDefaultSize="38%"
        listMinSize={300}
        detailMinSize={420}
        backLabel={TRIAGE_TITLES[bucket]}
        onBack={page.uncover}
        backActions={open.id && <TriageStepper entries={model.entries} open={open} />}
        list={
          <TriageList
            model={model}
            open={open}
            selected={isDetailOpen ? selected : undefined}
            toolbar={isMobile && toolbar}
            onClear={clear}
          />
        }
        detail={
          isDetailOpen ? (
            selected ? (
              <TriageDetail key={selected.item.id} entry={selected} />
            ) : (
              <IssueDetailSkeleton />
            )
          ) : null
        }
      />
    </div>
  )
}
