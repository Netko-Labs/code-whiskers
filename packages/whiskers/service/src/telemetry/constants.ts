import {
  ENVIRONMENT_ATTRIBUTE,
  OWNER_ATTRIBUTE,
  VERSION_ATTRIBUTE,
} from '@code-whiskers/whiskers-domain'
import { MAX_VALUE_DEPTH } from '../shared/jsonb'
import { DAY_MS, HOUR_MS } from '../shared/time'

const MIB = 1024 * 1024

/** One request may not flood the table; an OpenTelemetry Collector batches 8,192 by default. */
export const MAX_RECORDS_PER_REQUEST = 10_000
/** Parsing happens before that cap, so the body itself is bounded, sent and unpacked. */
export const OTLP_BODY_LIMITS = { sent: 5 * MIB, decoded: 20 * MIB, values: 1_000_000 }
/** What a line or a span may take of its batch and count once. Forty attributes are 80 objects. */
export const ROW_BYTES = 16 * 1024
export const ROW_VALUES = 100
/** What a batch counts for that was turned away: how large it is stays unknown. */
export const REFUSED_BATCH_ROWS = 100
/** OTLP spells one level of a value in up to four of its JSON, below nine for the record. */
export const MAX_BODY_DEPTH = 5 * MAX_VALUE_DEPTH
export const MAX_MESSAGE_CHARS = 8_000
/** Some instrumentations name a span after its whole SQL statement. */
export const MAX_NAME_CHARS = 1_000
/** What a row may carry besides its text, a long stack trace included: lists send rows whole. */
export const MAX_ATTRIBUTES_CHARS = 64_000
/** As long as a filter on it may be. */
export const MAX_IDENTITY_CHARS = 200
/** As long as `/v1/traces/:traceId` takes one; past a few thousand its index refuses the batch. */
export const MAX_ID_CHARS = 200
/** Longer than anybody waits for one span. Postgres fails to add up a length far past this. */
export const MAX_SPAN_MS = 30 * DAY_MS
/** More than a clock drifts. A row from further ahead would lead every list and outlive retention. */
export const MAX_CLOCK_LEAD_MS = HOUR_MS
export const INSERT_BATCH = 500
export const UNKNOWN_SERVICE = 'unknown'
export const SEVERITY_LEVELS = [
  { upTo: 4, level: 'TRACE' },
  { upTo: 8, level: 'DEBUG' },
  { upTo: 12, level: 'INFO' },
  { upTo: 16, level: 'WARN' },
  { upTo: 20, level: 'ERROR' },
  { upTo: 24, level: 'FATAL' },
] as const
export const MAX_SEVERITY = 24
/** Other names for the same six, from syslog and the common loggers, for lines without a number. */
export const LEVEL_WORDS: Record<string, string> = {
  CRIT: 'FATAL',
  CRITICAL: 'FATAL',
  ALERT: 'FATAL',
  EMERG: 'FATAL',
  EMERGENCY: 'FATAL',
  PANIC: 'FATAL',
  ERR: 'ERROR',
  SEVERE: 'ERROR',
  WARNING: 'WARN',
  NOTICE: 'INFO',
  INFORMATION: 'INFO',
  INFORMATIONAL: 'INFO',
  VERBOSE: 'DEBUG',
}
/** By position: OTLP asks for the number, some exporters send `SPAN_KIND_SERVER`. */
export const SPAN_KINDS = ['UNSPECIFIED', 'INTERNAL', 'SERVER', 'CLIENT', 'PRODUCER', 'CONSUMER']
/** Stored name first, then the names exporters use for it; OpenTelemetry has none for an owner. */
export const RESOURCE_ATTRIBUTES: Record<string, string[]> = {
  [ENVIRONMENT_ATTRIBUTE]: [ENVIRONMENT_ATTRIBUTE, 'deployment.environment'],
  [VERSION_ATTRIBUTE]: [VERSION_ATTRIBUTE],
  [OWNER_ATTRIBUTE]: [OWNER_ATTRIBUTE, 'owner', 'team'],
}
/** Where exporters put an event's name before OTLP had a field for it. */
export const EVENT_NAME_ATTRIBUTE = 'event.name'
export const RETENTION_INTERVAL_MS = HOUR_MS
export const USAGE_INTERVAL_MS = HOUR_MS
