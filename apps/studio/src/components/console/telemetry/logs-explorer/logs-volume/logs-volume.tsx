import { formatInteger, nounFor } from '@/components/shared/stats'
import { bandsOf, LEVEL_BANDS } from '../../shared/telemetry-levels'
import {
  LaneLabel,
  ReadoutRow,
  TimeChart,
  TimeLane,
  useTimeCursor,
  windowOf,
} from '../../shared/time-chart'
import { bandTotals, matchingLines, useLogVolume } from '../lib'
import { LevelKey } from './level-key'
import { describeVolume, type LogsVolumeProps, volumeColumns } from './lib'
import { VolumePlot } from './volume-plot'

/** How loud it was, and when. A stretch of it is a time range, a level of it a filter. */
export function LogsVolume({ explorer, hasLines }: LogsVolumeProps) {
  const { search, update } = explorer
  const { data: volume, isError, isPlaceholderData, retry } = useLogVolume(explorer)
  const columns = volumeColumns(volume)
  const cursor = useTimeCursor(columns.count, (span) => update(windowOf(columns, span)))
  const levels = search.levels ?? []
  const buckets = volume?.buckets ?? []
  const count = volume && matchingLines(buckets, levels)

  if (volume && levels.length === 0 && matchingLines(buckets) === 0) return null
  if (!volume && isError && !hasLines) return null

  return (
    <TimeChart
      columns={columns}
      cursor={cursor}
      label={`Lines over time. ${volume ? describeVolume(buckets) : ''}`}
      describe={(span) => describeVolume(buckets.slice(span.start, span.end + 1))}
      readout={(span) => {
        const totals = bandTotals(buckets.slice(span.start, span.end + 1))
        const rows = LEVEL_BANDS.filter(({ key }) => totals[key] > 0)
        if (rows.length === 0) return <span>No lines</span>
        return rows.map(({ key, label, fill }) => (
          <ReadoutRow key={key} swatch={fill} label={label} value={formatInteger(totals[key])} />
        ))
      }}
      className={isPlaceholderData ? 'opacity-60' : undefined}
    >
      <TimeLane
        columns={columns}
        cursor={cursor}
        className="h-16 cursor-crosshair md:h-auto"
        label={
          <LaneLabel
            value={count === undefined ? undefined : formatInteger(count)}
            name={nounFor(count, 'line')}
          >
            <LevelKey
              levels={levels}
              totals={volume && bandTotals(buckets)}
              onChange={(next) => update({ levels: next })}
            />
          </LaneLabel>
        }
      >
        <VolumePlot
          volume={volume}
          bands={bandsOf(levels).bands}
          isError={isError}
          onRetry={retry}
        />
      </TimeLane>
    </TimeChart>
  )
}
