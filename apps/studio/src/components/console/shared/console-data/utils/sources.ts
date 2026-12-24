import { ResponseError } from '@/integrations/observability'
import type {
  CountReach,
  CountSource,
  SourceQuery,
  SourceState,
  SourceStatus,
  Unanswered,
} from '../types'
import { ITEM_SOURCES, SOURCE_NAMES, WORKER_SILENT, WORKER_SOURCES } from '../values'

const LIST = new Intl.ListFormat('en', { type: 'conjunction' })

function statusOfEmpty(error: unknown): SourceStatus {
  if (!error) return 'pending'
  const isRefusal = error instanceof ResponseError && (error.status === 401 || error.status === 403)
  return isRefusal ? 'refused' : 'missing'
}

export function sourceStateOf({ data, error, dataUpdatedAt, isCut }: SourceQuery): SourceState {
  if (data === undefined) return { status: statusOfEmpty(error), answeredAt: 0 }
  const status = error ? 'stale' : 'ready'
  return { status, answeredAt: dataUpdatedAt, ...(isCut && { isCut }) }
}

export function unansweredOf<Name extends string>(
  sources: Partial<Record<Name, SourceState>>,
  names = Object.keys(sources) as Name[],
): Unanswered<Name> {
  const having = (...statuses: (SourceStatus | undefined)[]) =>
    names.filter((name) => sources[name] && statuses.includes(sources[name].status))
  return { missing: having('missing', 'refused'), waiting: having('pending') }
}

/** A count over these is the least it can be: one of them goes on past what was read. */
export function isCutShort<Name extends string>(
  sources: Partial<Record<Name, SourceState>>,
  names = Object.keys(sources) as Name[],
): boolean {
  return names.some((name) => sources[name]?.isCut)
}

/** Every read a count has to wait for before it is the whole truth. */
export function countSources({
  lists = ITEM_SOURCES,
  isScoped,
  isMine,
}: CountReach): CountSource[] {
  const names: CountSource[] = [...lists, 'decisions']
  if (isScoped) names.push('projects')
  if (isMine) names.push('viewer')
  return names
}

export function isWorkerSilent(missing: string[]): boolean {
  return WORKER_SOURCES.every((name) => missing.includes(name))
}

/** "Issues and log patterns did not load" */
export function listSentence(names: string[], verb: string): string {
  const list = LIST.format(names)
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} ${verb}`
}

/** All of the worker's lists missing at once is one problem, not three. */
export function missingSentence(missing: CountSource[]): string {
  if (isWorkerSilent(missing)) return WORKER_SILENT
  const names = missing.map((name) => SOURCE_NAMES[name])
  return listSentence(names, 'did not load')
}

/** The same beside a count, with what it does to it: undecided, everything still counts. */
export function missingNote(missing: CountSource[]): string {
  const isUndecided = missing.includes('decisions') && !isWorkerSilent(missing)
  return `${missingSentence(missing)}${isUndecided ? ', so done and snoozed items count too' : ''}.`
}
