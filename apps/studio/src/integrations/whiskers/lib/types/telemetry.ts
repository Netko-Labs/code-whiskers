import type { z } from 'zod'
import type {
  TELEMETRY_LEVELS,
  TRACE_SORTS,
  whiskersLatestTelemetrySchema,
  whiskersLogVolumeSchema,
  whiskersServiceStatsPageSchema,
  whiskersServiceStatsSchema,
  whiskersTraceContextSchema,
  whiskersTraceStatsSchema,
} from '../schemas'
import type { ProjectScope } from './projects'

export type TelemetryLevel = (typeof TELEMETRY_LEVELS)[number]
export type TraceSort = (typeof TRACE_SORTS)[number]
export type WhiskersLogVolume = z.infer<typeof whiskersLogVolumeSchema>
export type WhiskersVolumeBucket = WhiskersLogVolume['buckets'][number]
export type WhiskersTraceContext = z.infer<typeof whiskersTraceContextSchema>
export type WhiskersServiceStats = z.infer<typeof whiskersServiceStatsSchema>
export type WhiskersServiceStatsPage = z.infer<typeof whiskersServiceStatsPageSchema>
export type WhiskersServicePoint = WhiskersServiceStats['points'][number]
export type WhiskersServiceRun = WhiskersServiceStats['runs'][number]
export type WhiskersTraceStats = z.infer<typeof whiskersTraceStatsSchema>
export type WhiskersTracePoint = WhiskersTraceStats['points'][number]
export type WhiskersLatestTelemetry = z.infer<typeof whiskersLatestTelemetrySchema>

/** A relative window is resolved when the request is made, so a refetch slides it forward. */
export type WindowSpec = { sinceMs: number } | { from: number; to: number }
export type LogFilterParams = {
  projectIds: ProjectScope
  service?: string
  environment?: string
  levels?: TelemetryLevel[]
  q?: string
  traceId?: string
  spanId?: string
  attrs?: Record<string, string>
}

export type TraceFilterParams = {
  projectIds: ProjectScope
  service?: string
  environment?: string
  q?: string
  hasErrors?: boolean
  minMs?: number
}

/** Later pages read from where the first one did, so nothing is skipped or shown twice. */
export type TracePageParam = {
  before: string
  bounds: Record<string, string>
}
