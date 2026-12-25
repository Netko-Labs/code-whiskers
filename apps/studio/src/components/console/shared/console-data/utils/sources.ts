import { ResponseError } from '@/integrations/observability'
import { formatList } from '@/shared/format-names'
import { upperFirst } from '@/shared/letter-case'
import type { ConsoleScope } from '../../console-scope'
import { isUnanswered } from '../../failed-reads'
import type {
  CountReach,
  CountSource,
  ItemSource,
  SourceQuery,
  SourceState,
  SourceStatus,
  Unanswered,
} from '../types'
import { BUCKET_SOURCES, CUT_NOTES, LIST_OF_HELD, SOURCE_NAMES, WORKER_SILENT } from '../values'

function statusOfEmpty({ error, errorUpdateCount }: SourceQuery): SourceStatus {
  if (isUnanswered({ isPending: !error, errorUpdateCount })) return 'pending'
  const isRefusal = error instanceof ResponseError && (error.status === 401 || error.status === 403)
  return isRefusal ? 'refused' : 'missing'
}

/** Rows kept on screen while others are on their way are not yet an answer to what was asked. */
export const answerOf = (
  {
    data,
    error,
    dataUpdatedAt,
    errorUpdateCount,
    isPlaceholderData,
  }: Omit<SourceQuery, 'isCut'> & { isPlaceholderData: boolean },
  isCut = false,
): SourceQuery => ({
  data: isPlaceholderData ? undefined : data,
  error,
  dataUpdatedAt,
  errorUpdateCount,
  isCut,
})

/** A scope whose projects were not read asks for those of none: that is empty, and no answer. */
export const answerInScope = (
  answer: SourceQuery,
  { projectIds }: ConsoleScope,
  projects: SourceQuery,
): SourceQuery => (projectIds?.length === 0 && projects.data === undefined ? projects : answer)

export function sourceStateOf(query: SourceQuery): SourceState {
  const { data, error, dataUpdatedAt, isCut } = query
  if (data === undefined) return { status: statusOfEmpty(query), answeredAt: 0 }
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

/**
 * What was left out of a list that says neither how much nor how to reach it, in a sentence. Null
 * when a count over these is all there is.
 */
export function cutNote(
  sources: Partial<Record<CountSource, SourceState>>,
  names = Object.keys(sources) as CountSource[],
): string | null {
  const notes = names.flatMap((name) => (sources[name]?.isCut && CUT_NOTES[name]) || [])
  return notes.length > 0 ? [...new Set(notes)].join(' ') : null
}

/** Every read a count has to wait for before it is the whole truth. */
export function countSources({
  bucket = 'inbox',
  lists,
  isScoped,
}: CountReach = {}): CountSource[] {
  const names: CountSource[] = BUCKET_SOURCES[bucket].filter(
    (name) => !lists || lists.some((list) => list === (LIST_OF_HELD[name] ?? name)),
  )
  names.push('decisions')
  if (isScoped) names.push('projects')
  if (bucket === 'assigned') names.push('viewer')
  return names
}

/** Reviews, logs and whichever issues were asked for: the worker answers for all of them. */
export function isWorkerSilent(missing: string[]): boolean {
  const isMissing = (name: CountSource) => missing.includes(name)
  const isListMissing = (list: ItemSource, held: CountSource) => isMissing(list) || isMissing(held)
  return (
    isMissing('logs') && isListMissing('issues', 'held') && isListMissing('reviews', 'heldReviews')
  )
}

/** "Issues and log patterns did not load" */
export function listSentence(names: string[], verb: string): string {
  return `${upperFirst(formatList(names))} ${verb}`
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
