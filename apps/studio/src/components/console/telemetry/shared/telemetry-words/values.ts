import { DAY_MS, HOUR_MS, MINUTE_MS } from '@/shared/format-date'

/**
 * What was sent is shown character for character: both fonts would otherwise join `->` or `-<` into
 * one glyph.
 */
export const VERBATIM = '[font-variant-ligatures:none]'

/** What an exporter says about the process, on every line alike. */
export const RESOURCE_NAMES = /^(service|deployment|telemetry|process|host|container|k8s|os)\./

/** Shortest first: a rate is told in the first of them that counts to one. */
export const RATE_UNITS = [
  { label: 'min', ms: MINUTE_MS },
  { label: 'h', ms: HOUR_MS },
  { label: 'day', ms: DAY_MS },
] as const
