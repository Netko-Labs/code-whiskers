import { useIsMobile } from '@code-whiskers/ui/hooks/use-mobile'
import { useNavigate } from '@tanstack/react-router'
import { SplitView } from '@/components/shared/split-view'
import { TRIAGE_TITLES } from '../shared/console-data'
import { type TriageViewProps, useTriageItems } from './lib'
import { TriageDetail } from './triage-detail'
import { TriageList } from './triage-list'

/** Linear's inbox: what needs a human on the left, the selected item in full on the right. */
export function TriageView({ bucket, filter, selectedId }: TriageViewProps) {
  const { items, selected, gaps, isCut, retry } = useTriageItems(bucket, filter, selectedId)
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  /** Beside the list the first item opens by itself; covering the list takes a tap. */
  const isDetailOpen = !!selected && (!isMobile || !!selectedId)

  return (
    <SplitView
      listDefaultSize="38"
      listMinSize={300}
      detailMinSize={420}
      backLabel={TRIAGE_TITLES[bucket].title}
      onBack={() =>
        void navigate({
          to: '/console/triage/$bucket',
          params: { bucket },
          search: (prev) => ({ ...prev, sel: undefined }),
        })
      }
      list={
        <TriageList
          bucket={bucket}
          filter={filter}
          items={items}
          selectedId={isDetailOpen ? selected.id : ''}
          gaps={gaps}
          isCut={isCut}
          onRetry={retry}
        />
      }
      detail={isDetailOpen ? <TriageDetail key={selected.id} item={selected} /> : null}
    />
  )
}
