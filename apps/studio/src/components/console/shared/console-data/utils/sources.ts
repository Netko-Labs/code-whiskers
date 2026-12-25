import { ResponseError } from '@/integrations/observability'
import type {
  CountReach,
  CountSource,
  SourceQuery,
  SourceState,
  SourceStatus,
  Unanswered,
} from '../types'
import { BUCKET_SOURCES, CUT_NOTES, SOURCE_NAMES, WORKER_SILENT } from '../values'

const LIST = new Intl.ListFormat('en', { type: 'conjunction' })

function statusOfEmpty(error: unknown): SourceStatus {
  if (!error) return 'pending'
  const isRefusal = error instanceof ResponseError && (error.status === 401 || error.status === 403)
  return isRefusal ? 'refused' : 'missing'
}

/** Rows kept on screen while others are on their way are not yet an answer to what was asked. */
export const answerOf = (
  {
    data,
    error,
    dataUpdatedAt,
    isPlaceholderData,
  }: Omit<SourceQuery, 'isCut'> & { isPlaceholderData: boolean },
  isCut = false,
): SourceQuery => ({
  data: isPlaceholderData ? undefined : data,
  error,
  dataUpdatedAt,
  isCut,
})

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

/**
 * What was left out of a list that says neither how much nor how to reach it, in a sentence. Null
 * when a count over these is all there is.
 */
export function cutNote(
  sources: Partial<Record<CountSource, SourceState>>,
  names = Object.keys(sources) as CountSource[],
): string | null {
  const notes = names.flatMap((name) => (sources[name]?.isCut && CUT_NOTES[name]) || [])
  return notes.length > 0 ? notes.join(' ') : null
}

/** Every read a count has to wait for before it is the whole truth. */
export function countSources({
  bucket = 'inbox',
  lists,
  isScoped,
}: CountReach = {}): CountSource[] {
  const names: CountSource[] = BUCKET_SOURCES[bucket].filter(
    (name) => !lists || lists.some((list) => list === (name === 'held' ? 'issues' : name)),
  )
  names.push('decisions')
  if (isScoped) names.push('projects')
  if (bucket === 'assigned') names.push('viewer')
  return names
}

/** Reviews, logs and whichever issues were asked for: the worker answers for all of them. */
export function isWorkerSilent(missing: string[]): boolean {
  const isMissing = (name: CountSource) => missing.includes(name)
  return isMissing('reviews') && isMissing('logs') && (isMissing('issues') || isMissing('held'))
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
