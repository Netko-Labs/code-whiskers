import { cn } from '@code-whiskers/ui/lib/utils'
import { DataListHeader } from '@/components/shared/data-list'
import { TONE_DOT } from '@/components/shared/status'
import { severityTone } from '../../shared/ring-state'
import { SEVERITY_ORDER } from '../shared/review-model'
import { COLUMN, PLACE_AND_TICKS, TICK_HEIGHT, TICK_WIDTH } from './lib'

export function DirectoryListHeader() {
  return (
    <div aria-hidden className="@container/list">
      <DataListHeader className="@max-2xl/list:hidden">
        <span className={PLACE_AND_TICKS}>
          <span>Directory</span>
          <span className="flex min-w-0 items-center gap-4 overflow-hidden">
            Findings
            <span className="flex gap-3 font-normal">
              {SEVERITY_ORDER.map((severity) => (
                <span key={severity} className="flex h-4 items-end gap-1.5 leading-4">
                  <span
                    style={{ height: TICK_HEIGHT[severity], width: TICK_WIDTH }}
                    className={TONE_DOT[severityTone(severity)]}
                  />
                  {severity}
                </span>
              ))}
            </span>
          </span>
        </span>
        <span className={cn(COLUMN.total, 'shrink-0')}>Total</span>
        <span className={cn(COLUMN.pulls, 'shrink-0')}>Pull requests</span>
        <span className={cn(COLUMN.last, 'shrink-0')}>Last</span>
        <span className="w-3.5 shrink-0" />
      </DataListHeader>
    </div>
  )
}
