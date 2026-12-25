import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  LIMIT_VARIABLES,
  type LimitName,
  type LimitOrigin,
  type LimitsReport,
  type StudioLimits,
} from '@code-whiskers/whiskers-domain'
import { studioReviewer } from '../review/providers'
import type { IngestLimits, RetentionDays } from './types'

let lastAnswer: Partial<StudioLimits> | null = null

/** As little known of studio's limits as when the process starts. */
export const forgetLimits = (): void => {
  lastAnswer = null
}

/** Studio's limits, or its last ones while it is silent; null when it never said. */
async function studioLimits(): Promise<Partial<StudioLimits> | null> {
  const studio = await studioReviewer()
  if (studio) lastAnswer = studio.limits ?? {}
  return lastAnswer
}

function inheritedLimit(name: LimitName): number {
  const { review, telemetry, ingest } = whiskersEnvConfig
  return {
    maxConcurrentReviews: review.maxConcurrentReviews,
    errorRetentionDays: telemetry.errorEventRetentionDays,
    telemetryRetentionDays: telemetry.retentionDays,
    ingestErrorsPerMinute: ingest.errorsPerMinute,
    ingestTelemetryPerMinute: ingest.telemetryPerMinute,
  }[name]
}

/** Read at every admission, so a change in the console counts from the next review on. */
export async function maxConcurrentReviews(): Promise<number> {
  return (await studioLimits())?.maxConcurrentReviews ?? inheritedLimit('maxConcurrentReviews')
}

/**
 * Null while a studio that should know has not said: rows deleted on a guess are gone, and it may
 * have been told to keep them longer than the env does.
 */
export async function retentionDays(): Promise<RetentionDays | null> {
  const limits = await studioLimits()
  if (!limits && whiskersEnvConfig.app.internalToken) return null
  return {
    errors: limits?.errorRetentionDays ?? inheritedLimit('errorRetentionDays'),
    telemetry: limits?.telemetryRetentionDays ?? inheritedLimit('telemetryRetentionDays'),
  }
}

/** By what studio said last. Ingest waits for nobody, so somebody else has to ask from time to time. */
export const ingestLimits = (): IngestLimits => ({
  errors: lastAnswer?.ingestErrorsPerMinute ?? inheritedLimit('ingestErrorsPerMinute'),
  telemetry: lastAnswer?.ingestTelemetryPerMinute ?? inheritedLimit('ingestTelemetryPerMinute'),
})

export const refreshLimits = async (): Promise<void> => {
  await studioLimits()
}

/** Every limit in force, who said so and what it falls back to. */
export async function limitsReport(env: NodeJS.ProcessEnv = process.env): Promise<LimitsReport> {
  const limits = await studioLimits()
  const originOf = (name: LimitName): LimitOrigin => {
    const stored = limits?.[name] ?? null
    const fallback = inheritedLimit(name)
    const variable = env[LIMIT_VARIABLES[name]]?.trim() ? LIMIT_VARIABLES[name] : null
    const source = stored !== null ? 'console' : variable ? 'env' : 'default'
    return { value: stored ?? fallback, source, variable, fallback }
  }
  return {
    maxConcurrentReviews: originOf('maxConcurrentReviews'),
    errorRetentionDays: originOf('errorRetentionDays'),
    telemetryRetentionDays: originOf('telemetryRetentionDays'),
    ingestErrorsPerMinute: originOf('ingestErrorsPerMinute'),
    ingestTelemetryPerMinute: originOf('ingestTelemetryPerMinute'),
  }
}
