import type { TelemetryLevel, WhiskersLogVolume } from '@/integrations/whiskers'
import type { LevelBand } from '../../../shared/telemetry-levels'
import type { ExplorerPartProps } from '../../lib'

export type LogsVolumeProps = ExplorerPartProps & {
  /** Whether the list under the chart was read: when neither was, the list says so for both. */
  hasLines: boolean
}

export type LevelKeyProps = {
  levels: TelemetryLevel[]
  /** Absent while the lines are being counted, and when they could not be. */
  totals: Record<LevelBand, number> | undefined
  onChange: (levels: TelemetryLevel[]) => void
}

export type VolumePlotProps = {
  volume: WhiskersLogVolume | undefined
  bands: LevelBand[]
  isError: boolean
  onRetry: () => void
}
