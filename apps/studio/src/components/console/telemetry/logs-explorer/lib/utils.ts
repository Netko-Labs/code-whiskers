import type {
  LogFilterParams,
  ProjectScope,
  TelemetryLevel,
  WhiskersLogPattern,
  WhiskersVolumeBucket,
} from '@/integrations/whiskers'
import { upperFirst } from '@/shared/letter-case'
import { searchText } from '../../../shared/console-routing'
import { projectScopeValue } from '../../../shared/console-scope'
import { patternFilter } from '../../../shared/log-pattern'
import {
  bandsOf,
  isTelemetryLevel,
  LEVEL_BANDS,
  type LevelBand,
  sortedLevels,
} from '../../shared/telemetry-levels'
import { parseRangeSearch, WITHOUT_TAB } from '../../shared/telemetry-time'
import type { LogChip, LogSearch, ParsedQuery, QueryToken, ScopedLogSearch } from './types'
import {
  ENVIRONMENT_KEYS,
  LEGACY_TAB_LEVELS,
  LEVEL_KEYS,
  MAX_ATTRS,
  SERVICE_KEYS,
  TRACE_KEYS,
  UNFINISHED_KEY,
} from './values'

function parseLevels(value: unknown, tab: unknown): TelemetryLevel[] | undefined {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  const levels = raw.map((level) => String(level).trim().toLowerCase()).filter(isTelemetryLevel)
  if (levels.length) return sortedLevels(levels)
  const legacy = LEGACY_TAB_LEVELS[Number(tab) as keyof typeof LEGACY_TAB_LEVELS]
  return legacy && sortedLevels([...legacy])
}

function parseAttrs(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const entries = Object.entries(value)
    .map(([key, raw]) => [searchText(key), searchText(raw)] as const)
    .filter((entry): entry is readonly [string, string] => !!entry[0] && !!entry[1])
    .slice(0, MAX_ATTRS)
  return entries.length ? Object.fromEntries(entries) : undefined
}

/** The URL is untrusted input; legacy `?tab=` and a trace id typed into `q` still land well. */
export function parseLogSearch(input: Record<string, unknown>): LogSearch {
  return {
    ...WITHOUT_TAB,
    ...parseRangeSearch(input),
    q: searchText(input.q),
    service: searchText(input.service),
    environment: searchText(input.environment),
    levels: parseLevels(input.levels, input.tab),
    attrs: parseAttrs(input.attrs),
    traceId: searchText(input.traceId),
    view: input.view === 'patterns' ? 'patterns' : undefined,
  }
}

/**
 * The next URL, from what was read of this one: a legacy `?tab=` must not outlive its level. Keys
 * that are not this page's own stay.
 */
export function nextLogSearch(
  previous: Record<string, unknown>,
  patch: Partial<LogSearch>,
): LogSearch {
  return cleanLogSearch({ ...previous, ...parseLogSearch(previous), ...patch })
}

/** Drops empty values so URLs stay short and equal searches compare equal. */
export function cleanLogSearch(search: LogSearch): LogSearch {
  const clean: LogSearch = {}
  for (const [key, value] of Object.entries(search) as [keyof LogSearch, unknown][]) {
    if (value === undefined || value === '') continue
    if (Array.isArray(value) && value.length === 0) continue
    if (typeof value === 'object' && !Array.isArray(value) && !Object.keys(value ?? {}).length) {
      continue
    }
    Object.assign(clean, { [key]: value })
  }
  return clean
}

export function toLogFilter(search: LogSearch, projectIds: ProjectScope): LogFilterParams {
  return {
    projectIds,
    service: search.service,
    environment: search.environment,
    levels: search.levels,
    q: search.q,
    traceId: search.traceId,
    attrs: search.attrs,
  }
}

export function isLogSearchFiltered(search: LogSearch): boolean {
  return !!(
    search.q ||
    search.service ||
    search.environment ||
    search.levels?.length ||
    search.traceId ||
    Object.keys(search.attrs ?? {}).length
  )
}

export function tokenOf(key: string, value: string): QueryToken {
  const name = key.toLowerCase()
  if (SERVICE_KEYS.includes(name)) return { kind: 'service', value }
  if (ENVIRONMENT_KEYS.includes(name)) return { kind: 'environment', value }
  if (TRACE_KEYS.includes(name)) return { kind: 'trace', value }
  const level = value.toLowerCase()
  if (LEVEL_KEYS.includes(name) && isTelemetryLevel(level)) return { kind: 'level', value: level }
  return { kind: 'attr', key, value }
}

/**
 * `key:value` words become filters; everything else is the free-text search. URLs stay text. It is
 * one phrase anyway, so quotes around all of it say nothing, and no line has them.
 */
export function parseQueryText(input: string): ParsedQuery {
  const tokens: QueryToken[] = []
  const words: string[] = []
  for (const word of input.match(/(?:[^\s"]+|"[^"]*")+/g) ?? []) {
    const match = word.match(/^([\w.-]+):(?!\/\/)(.+)$/)
    const value = match?.[2]?.replace(/^"|"$/g, '')
    if (match?.[1] && value) tokens.push(tokenOf(match[1], value))
    else words.push(word)
  }
  const text = words.join(' ').trim()
  return { tokens, text: text.replace(/^"([^"]*)"$/, '$1') }
}

/**
 * The words of a draft, which narrow the list while they are typed. A `key:value` waits for Enter:
 * half of `status:500` is a filter too.
 */
export function wordsOf(draft: string): string {
  const words = parseQueryText(draft).text.split(' ')
  return words.filter((word) => !UNFINISHED_KEY.test(word)).join(' ')
}

export function applyQuery(search: LogSearch, parsed: ParsedQuery): LogSearch {
  const next: LogSearch = { ...search, q: parsed.text || undefined }
  for (const token of parsed.tokens) {
    if (token.kind === 'service') next.service = token.value
    if (token.kind === 'environment') next.environment = token.value
    if (token.kind === 'trace') next.traceId = token.value
    if (token.kind === 'level') next.levels = sortedLevels([...(next.levels ?? []), token.value])
    if (token.kind === 'attr' && Object.keys(next.attrs ?? {}).length < MAX_ATTRS) {
      next.attrs = { ...next.attrs, [token.key]: token.value }
    }
  }
  return cleanLogSearch(next)
}

/** A starting name for "Save view": what the filters say, in a few words. */
export function suggestViewName(search: LogSearch): string {
  const isNamed = search.service || search.environment
  const levels = search.levels?.join(' and ')
  const parts = [
    search.service,
    search.environment,
    levels && (isNamed ? levels : upperFirst(levels)),
    search.q && `“${search.q}”`,
    ...Object.entries(search.attrs ?? {}).map(([key, value]) => `${key}=${value}`),
  ].filter(Boolean)
  return (parts.length ? parts.join(' · ') : 'All logs').slice(0, 80)
}

/**
 * What no control on the page shows: the trace, the attributes, and a level finer than the chart's
 * own four. Each chip carries the patch that removes it.
 */
export function logChips(search: LogSearch): LogChip[] {
  const chips: LogChip[] = []
  const levels = search.levels ?? []
  if (!bandsOf(levels).isWhole) {
    chips.push({
      key: 'levels',
      label: 'level',
      value: levels.join(', '),
      without: { levels: undefined },
    })
  }
  if (search.traceId) {
    chips.push({
      key: 'trace',
      label: 'trace',
      value: search.traceId,
      without: { traceId: undefined },
    })
  }
  for (const [key, value] of Object.entries(search.attrs ?? {})) {
    const { [key]: _removed, ...rest } = search.attrs ?? {}
    chips.push({ key: `attr:${key}`, label: key, value, without: { attrs: rest } })
  }
  return chips
}

/** The lines behind one inbox item, which is a shape of error lines over the last day. */
export function logPatternSearch({
  projectId,
  service,
  pattern,
  samples,
}: WhiskersLogPattern): ScopedLogSearch {
  return {
    ...patternFilter({ service, pattern, sample: samples[0]?.message }),
    levels: ['fatal', 'error'],
    range: '24h',
    scope: projectScopeValue(projectId),
  }
}

export function bandTotals(buckets: WhiskersVolumeBucket[]): Record<LevelBand, number> {
  const totals: Record<LevelBand, number> = { error: 0, warn: 0, info: 0, debug: 0 }
  for (const bucket of buckets) {
    for (const { key } of LEVEL_BANDS) totals[key] += bucket[key]
  }
  return totals
}

/** How many lines the page lists: every level is counted, the filter lets some of them through. */
export function matchingLines(
  buckets: WhiskersVolumeBucket[],
  levels: TelemetryLevel[] = [],
): number {
  const { bands } = bandsOf(levels)
  const totals = bandTotals(buckets)
  return LEVEL_BANDS.filter(({ key }) => bands.length === 0 || bands.includes(key)).reduce(
    (sum, { key }) => sum + totals[key],
    0,
  )
}
