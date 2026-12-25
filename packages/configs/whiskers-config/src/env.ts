import { dsnOf, environmentOf, releaseOf } from '@code-whiskers/observability'
import {
  DEFAULT_LIMITS,
  type WhiskersConfig,
  WhiskersConfigSchema,
} from '@code-whiskers/whiskers-domain'
import { githubConfigFrom } from './github'
import { mentionConfigFrom, reviewConfigFrom } from './review'
import { numeric } from './utils'

const whiskersConfig: WhiskersConfig = {
  app: {
    dev: process.env.NODE_ENV !== 'production',
    port: Number(process.env.PORT ?? 3002),
    webBaseUrl: process.env.WEB_BASE_URL ?? 'https://studio.localhost',
    // Studio's value: asked for on /v1 and /internal, and sent to its /api/internal. Empty closes all.
    internalToken: process.env.INTERNAL_TOKEN ?? '',
  },
  db: {
    url: process.env.DATABASE_URL ?? '',
  },
  github: githubConfigFrom(process.env),
  openrouter: {
    apiKey: process.env.OPENROUTER_API_KEY ?? '',
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY ?? '',
  },
  aiGateway: {
    apiKey: process.env.AI_GATEWAY_API_KEY ?? '',
  },
  review: reviewConfigFrom(process.env),
  mention: mentionConfigFrom(process.env),
  telemetry: {
    retentionDays:
      numeric(process.env, 'TELEMETRY_RETENTION_DAYS') ?? DEFAULT_LIMITS.telemetryRetentionDays,
    errorEventRetentionDays:
      numeric(process.env, 'ERROR_EVENT_RETENTION_DAYS') ?? DEFAULT_LIMITS.errorRetentionDays,
  },
  ingest: {
    errorsPerMinute:
      numeric(process.env, 'INGEST_ERRORS_PER_MINUTE') ?? DEFAULT_LIMITS.ingestErrorsPerMinute,
    telemetryPerMinute:
      numeric(process.env, 'INGEST_TELEMETRY_PER_MINUTE') ??
      DEFAULT_LIMITS.ingestTelemetryPerMinute,
  },
  observability: {
    serviceName: 'whiskers',
    release: releaseOf(process.env),
    environment: environmentOf(process.env),
    dsn: dsnOf(process.env.SENTRY_DSN),
  },
}

export const whiskersEnvConfig = WhiskersConfigSchema.parse(whiskersConfig)
