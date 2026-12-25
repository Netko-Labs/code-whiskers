import { hashKey } from '@tanstack/react-query'
import type { SavedQuery, SavedQuerySection } from '@/integrations/studio-api'
import { formatLimit, parseRangeSearch, rangeLabel } from '../../../telemetry/shared/telemetry-time'
import type { ConsoleScopeSearch } from '../../console-routing'
import { PROJECT_SCOPE_PREFIX } from '../../console-scope'
import { shortRelease } from '../../issue-lifecycle'
import type { FilterWords, ReadParams, ViewFormProps, ViewParams, ViewTeam } from './types'
import { RANGE_FALLBACK, SORT_WORDS, STATUS_WORDS, VIEW_SECTION_LABEL } from './values'

const isSet = (value: unknown): boolean =>
  value !== undefined && value !== null && value !== '' && value !== false

const filtersOn = (params: ViewParams): ViewParams =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => isSet(value)))

/**
 * What a view keeps: every filter the page has on, and where the console looks. `null` is every
 * repository or organization, said out loud: a view saved without one leaves the reader's alone.
 */
export function viewParamsOf(params: ViewParams, { scope, org }: ConsoleScopeSearch): ViewParams {
  const { saved: _opened, scope: _scope, org: _org, ...filters } = params
  return { ...filtersOn(filters), scope: scope ?? null, org: org ?? null }
}

/** What a view was saved with. One from before `params` kept a tab, a search and a service apart. */
export function paramsOf({ params, tab, query, service }: SavedQuery): ViewParams {
  if (Object.keys(params).length > 0) return params
  return { tab, q: query ?? undefined, service: service ?? undefined }
}

/** The page reads both, so an older spelling of the same filters does not pass for a change. */
export function isSameView(saved: ViewParams, current: ViewParams, read: ReadParams): boolean {
  const { scope, org, ...filters } = current
  const isKept = (key: string, value: unknown) => !(key in saved) || (saved[key] ?? null) === value
  return (
    isKept('scope', scope) &&
    isKept('org', org) &&
    hashKey([filtersOn(read(saved))]) === hashKey([filters])
  )
}

const text = (value: unknown): string =>
  typeof value === 'object' ? JSON.stringify(value) : String(value)

const quoted: FilterWords = (value) => `“${text(value)}”`

/** In reading order: what, where, then how it is sorted. */
const WORDS: Record<string, FilterWords> = {
  regressed: () => 'regressions',
  status: (value) => STATUS_WORDS[text(value)] ?? null,
  levels: (value) => (Array.isArray(value) ? value.map(text).join(' and ') : text(value)),
  errors: () => 'failed',
  mine: () => 'assigned to you',
  service: (value) => `service ${text(value)}`,
  environment: (value) => `in ${text(value).replaceAll(',', ' or ')}`,
  release: (value) => `release ${shortRelease(text(value))}`,
  traceId: (value) => `trace ${text(value).slice(0, 8)}`,
  attrs: (value) =>
    Object.entries((value ?? {}) as ViewParams)
      .map(([key, wanted]) => `${key} = ${text(wanted)}`)
      .join(', '),
  minMs: (value) => `slower than ${formatLimit(Number(value))}`,
  q: quoted,
  view: (value) => (value === 'patterns' ? 'grouped into patterns' : null),
  sort: (value) => SORT_WORDS[text(value)] ?? null,
}

const RANGE_KEYS = ['range', 'from', 'to']
const PLACE_KEYS = ['org', 'scope', 'saved']

/** A page may gain a filter this list has not heard of; it is named rather than left out. */
function filterWords(params: ViewParams): string[] {
  const known = Object.keys(WORDS).filter((key) => key in params)
  const unknown = Object.keys(params).filter(
    (key) => !(key in WORDS) && !RANGE_KEYS.includes(key) && !PLACE_KEYS.includes(key),
  )
  return [
    ...known.map((key) => (isSet(params[key]) ? (WORDS[key]?.(params[key]) ?? '') : '')),
    ...unknown.map((key) => (isSet(params[key]) ? `${key} ${text(params[key])}` : '')),
  ].filter(Boolean)
}

/** The address leaves the default out, yet the list shows no more than what is unresolved. */
const withStatus = (params: ViewParams): ViewParams =>
  params.regressed ? params : { ...params, status: params.status ?? 'unresolved' }

function placeWords(
  { scope, org }: ViewParams,
  projectName: (id: string) => string,
): string | null {
  if (typeof scope !== 'string') return typeof org === 'string' ? `in ${org}` : null
  if (!scope.startsWith(PROJECT_SCOPE_PREFIX)) return `in ${scope}`
  return `in ${projectName(scope.slice(PROJECT_SCOPE_PREFIX.length))}`
}

/** `Live logs: error and fatal, service checkout, last 6 hours, in acme-labs/checkout`. */
export function describeView(
  section: SavedQuerySection,
  params: ViewParams,
  projectName: (id: string) => string,
): string {
  const range =
    section === 'issues'
      ? null
      : rangeLabel(parseRangeSearch(params), RANGE_FALLBACK[section]).replace(/^Last/, 'last')
  const words = [
    ...filterWords(section === 'issues' ? withStatus(params) : params),
    range,
    placeWords(params, projectName),
  ]
  return `${VIEW_SECTION_LABEL[section]}: ${words.filter(Boolean).join(', ')}`
}

/** `acme-labs/checkout` belongs to `acme-labs`; a project scope names no organization. */
export function scopeOwnerOf({ scope, org }: ConsoleScopeSearch): string | null {
  return org ?? (scope?.includes('/') ? (scope.split('/')[0] ?? null) : null)
}

/** Theirs, then the one a view is still shared with after its owner left it. */
export function teamsFor(
  theirs: ViewTeam[],
  { isShared, installationId, organization }: ViewFormProps['initial'],
): ViewTeam[] {
  const isTheirs = theirs.some((team) => team.installationId === installationId)
  if (!isShared || !installationId || !organization || isTheirs) return theirs
  return [...theirs, { installationId, login: organization }]
}

/** The organization a view goes to when sharing is switched on. */
export function defaultTeamOf(
  teams: ViewTeam[],
  preferred: string | null | undefined,
): ViewTeam | null {
  const wanted = preferred?.toLowerCase()
  return teams.find((team) => team.login.toLowerCase() === wanted) ?? teams[0] ?? null
}

/** Who opens it, in the words a list or a delete question uses. */
export function audienceOf(saved: Pick<SavedQuery, 'isShared' | 'organization'>): string {
  return saved.isShared && saved.organization ? `Shared with ${saved.organization}` : 'Only you'
}
