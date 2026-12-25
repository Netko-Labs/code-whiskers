import {
  MAX_CONCURRENT_REVIEWS_LIMIT,
  MAX_INGEST_PER_MINUTE,
  MAX_RETENTION_DAYS,
} from '@code-whiskers/studio-domain'
import type { LimitSpec } from './types'

export const LIMIT_SPECS: LimitSpec[] = [
  {
    name: 'maxConcurrentReviews',
    label: 'Reviews at the same time',
    description: 'The rest wait their turn',
    max: MAX_CONCURRENT_REVIEWS_LIMIT,
  },
  {
    name: 'errorRetentionDays',
    label: 'Keep errors for',
    description: 'Each single event. Issues, their counts and reviews stay',
    max: MAX_RETENTION_DAYS,
    unit: 'days',
    holds: 'errors',
  },
  {
    name: 'telemetryRetentionDays',
    label: 'Keep logs and traces for',
    description: 'There are far more of them, so they get a clock of their own',
    max: MAX_RETENTION_DAYS,
    unit: 'days',
    holds: 'logs and traces',
  },
  {
    name: 'ingestErrorsPerMinute',
    label: 'Errors from one project',
    description: 'Anyone can read the key in a DSN. What goes past this is turned away',
    max: MAX_INGEST_PER_MINUTE,
    unit: 'a minute',
  },
  {
    name: 'ingestTelemetryPerMinute',
    label: 'Logs and spans from one project',
    description: 'Each line and each span counts. Most exporters send again what was turned away',
    max: MAX_INGEST_PER_MINUTE,
    unit: 'a minute',
  },
]
