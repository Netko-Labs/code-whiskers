/**
 * What was sent is shown character for character: both fonts would otherwise join `->` or `-<` into
 * one glyph.
 */
export const VERBATIM = '[font-variant-ligatures:none]'

/** What an exporter says about the process, on every line alike. */
export const RESOURCE_NAMES = /^(service|deployment|telemetry|process|host|container|k8s|os)\./

/** Shortest first: a rate is told in the first of them that counts to one. */
export const RATE_UNITS = [
  { label: 'min', ms: 60_000 },
  { label: 'h', ms: 3_600_000 },
  { label: 'day', ms: 86_400_000 },
] as const
