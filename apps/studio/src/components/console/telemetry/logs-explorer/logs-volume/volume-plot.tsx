import { formatInteger } from '@/components/shared/stats'
import { PeakLabel, PlotFallback, TimeBars } from '../../shared/time-chart'
import { peakOf, type VolumePlotProps, volumeBars } from './lib'

export function VolumePlot({ volume, bands, isError, onRetry }: VolumePlotProps) {
  if (!volume) return <PlotFallback isError={isError} onRetry={onRetry} />

  const peak = peakOf(volume.buckets)
  return (
    <>
      <PeakLabel value={formatInteger(peak)} />
      <span className="absolute inset-x-0 top-4 bottom-0">
        <TimeBars bars={volumeBars(volume.buckets, bands)} peak={peak} />
      </span>
    </>
  )
}
