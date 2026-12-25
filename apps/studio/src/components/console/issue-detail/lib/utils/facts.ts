import { countOf } from '@/components/shared/stats'
import type { WhiskersEventDetail, WhiskersEventRequest } from '@/integrations/whiskers'
import type { Fact, FactGroup, FactValues, MachineGroup } from '../types'
import { MACHINE_CONTEXTS, SUMMARY_KEYS, TRACE_CONTEXT } from '../values'
import { errorsOf } from './stack'

/** Deeper than this a value reads better as the JSON it came as. */
const MAX_DEPTH = 2

const isGroup = (value: unknown): value is FactValues =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isPlain = (value: unknown) => typeof value !== 'object' || value === null

function textOf(value: unknown): string {
  if (typeof value === 'string') return value || '""'
  if (Array.isArray(value) && value.length > 0 && value.every(isPlain)) {
    return value.map(textOf).join(', ')
  }
  return JSON.stringify(value) ?? String(value)
}

/** A name breaks after a separator before it breaks inside a word. */
export function wordsOf(name: string): string[] {
  return name.split(/(?<=[._:/-])(?=.)/)
}

/** One row per value; a group inside a group reads as `coupon.code`. */
export function factsOf(values: FactValues | null, prefix = '', depth = 0): Fact[] {
  return Object.entries(values ?? {}).flatMap(([name, value]) => {
    const label = `${prefix}${name}`
    if (isGroup(value) && depth < MAX_DEPTH && Object.keys(value).length > 0) {
      return factsOf(value, `${label}.`, depth + 1)
    }
    return [{ label, value: textOf(value) }]
  })
}

const isFilled = (group: FactGroup) => group.facts.length > 0

function eventFacts(event: WhiskersEventDetail): Fact[] {
  const { eventId, transaction, logger, dist, traceId, serverName, platform, sdk } = event
  const facts = {
    id: eventId,
    transaction,
    logger,
    dist,
    trace: traceId,
    server: serverName,
    platform,
    sdk,
  }
  return Object.entries(facts)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([label, value]) => ({ label, value }))
}

const isMachine = (name: string) => MACHINE_CONTEXTS.has(name)

/** Who and what this event was about, then what the app added; the machine it ran on is apart. */
export function contextGroups(event: WhiskersEventDetail): FactGroup[] {
  const own = Object.entries(event.contexts).filter(
    ([name]) => name !== TRACE_CONTEXT && !isMachine(name),
  )
  return [
    { key: 'user', title: 'User', facts: factsOf(event.user) },
    { key: 'tags', title: 'Tags', facts: factsOf(event.tags) },
    ...own.map(([name, values]) => ({
      key: `context-${name}`,
      title: name,
      facts: factsOf(values),
    })),
    { key: 'extra', title: 'Extra', facts: factsOf(event.extra) },
    { key: 'event', title: 'Event', facts: eventFacts(event) },
  ].filter(isFilled)
}

/** Its name and version where it has them; otherwise only how much there is to open. */
function summaryOf(facts: Fact[]): string {
  const known = SUMMARY_KEYS.flatMap((key) => facts.find(({ label }) => label === key)?.value ?? [])
  // A phone's family and model are often one name.
  const told = known.filter((value, i) => !known.slice(0, i).some((name) => name.includes(value)))
  return told.length === 0 ? countOf(facts.length, 'value') : told.slice(0, 2).join(' ')
}

export function machineGroups(event: WhiskersEventDetail): MachineGroup[] {
  return Object.entries(event.contexts)
    .filter(([name]) => isMachine(name))
    .map(([name, values]) => ({ key: name, title: name, facts: factsOf(values) }))
    .filter(isFilled)
    .map((group) => ({ ...group, summary: summaryOf(group.facts) }))
}

function queryFacts(query: string | null): Fact[] {
  return [...new URLSearchParams(query ?? '')].map(([label, value]) => ({
    label,
    value: textOf(value),
  }))
}

/** Its query, whether the SDK sent it apart or left it on the address. */
export function addressOf({ url, query }: Pick<WhiskersEventRequest, 'url' | 'query'>) {
  const [, path, onUrl, fragment = ''] = /^([^?]*)\??([^#]*)(#.*)?$/s.exec(url ?? '') ?? []
  return { address: `${path}${fragment}`, query: query?.replace(/^\?/, '') || onUrl || null }
}

export function requestGroups(request: WhiskersEventRequest): FactGroup[] {
  const { headers, cookies, data } = request
  const body = isGroup(data)
    ? factsOf(data)
    : data === null
      ? []
      : [{ label: '', value: textOf(data) }]
  const names = Object.keys(cookies ?? {})
  return [
    { key: 'body', title: 'Body', facts: body },
    { key: 'query', title: 'Query', facts: queryFacts(addressOf(request).query) },
    { key: 'headers', title: 'Headers', facts: factsOf(headers) },
    {
      key: 'cookies',
      title: 'Cookie names',
      facts: names.length > 0 ? [{ label: '', value: names.join(', ') }] : [],
    },
  ].filter(isFilled)
}

/** What the SDK did not send, so an absent section does not read as a page that failed. */
export function missingParts(event: WhiskersEventDetail): string[] {
  const parts: [string, boolean][] = [
    ['stack trace', errorsOf(event).length > 0],
    ['breadcrumbs', event.breadcrumbs.length > 0],
    ['request', event.request !== null],
    ['user', event.user !== null],
    ['trace', event.traceId !== null],
  ]
  return parts.filter(([, isSent]) => !isSent).map(([name]) => name)
}
