import type { QueryClient } from '@tanstack/react-query'
import { countOf, formatInteger } from '@/components/shared/stats'
import {
  type WhiskersProject,
  type WhiskersProjectKey,
  whiskersProjectsQuery,
} from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import { formatAgo } from '@/shared/format-date'
import { DEFAULT_PLATFORM } from '../../../shared/project-setup'
import { isOnlyTested, isReceiving, isShut, lastSignalAt } from '../../../shared/ring-state'
import type { KeyChange, SignalRow } from './types'

/** The answer the page opens with: is it alive, and since when. */
export function headlineOf(project: WhiskersProject, now = new Date()): string {
  if (isShut(project)) return 'Every client key is disabled, so nothing it sends is accepted.'
  const last = lastSignalAt(project)
  if (!last) {
    return isOnlyTested(project)
      ? 'Only the test event has landed. The app has not sent anything yet.'
      : 'Nothing received yet.'
  }
  const noun = signalRowsOf(project, now).find(({ at }) => at?.getTime() === last.getTime())?.noun
  return `${isReceiving(last, now) ? 'Receiving' : 'Quiet'}. The last ${noun} came ${formatAgo(last, now)}.`
}

function lastOne(at: SignalRow['at'], now: Date): string {
  if (at === undefined) return ''
  return at ? `Last one ${formatAgo(at, now)}` : 'None received'
}

function openIssuesOf({ openIssues }: WhiskersProject): string {
  if (openIssues === undefined) return 'See issues'
  return openIssues === 0 ? 'No open issues' : countOf(openIssues, 'open issue')
}

export function signalRowsOf(project: WhiskersProject, now = new Date()): SignalRow[] {
  const { lastEventAt, lastLogAt, lastSpanAt } = project
  return [
    {
      label: 'Errors',
      noun: 'error',
      at: lastEventAt,
      words: isOnlyTested(project) ? 'Only the test event' : lastOne(lastEventAt, now),
      path: '/console/issues',
      action: openIssuesOf(project),
      platform: DEFAULT_PLATFORM,
    },
    {
      label: 'Logs',
      noun: 'log',
      at: lastLogAt,
      words: lastOne(lastLogAt, now),
      path: '/console/live-logs',
      action: 'See logs',
      platform: 'otlp',
    },
    {
      label: 'Traces',
      noun: 'trace',
      at: lastSpanAt,
      words: lastOne(lastSpanAt, now),
      path: '/console/traces',
      action: 'See traces',
      platform: 'otlp',
    },
  ]
}

/** Requests, because nobody read what was in one that was turned away. */
export function refusalWords({ refusedToday }: WhiskersProject): string[] {
  if (!refusedToday) return []
  const { errors, telemetry, perMinute } = refusedToday
  const words: [number, string][] = [
    [errors, countOf(perMinute.errors, 'error')],
    [telemetry, `${formatInteger(perMinute.telemetry)} log lines and spans`],
  ]
  return words
    .filter(([count]) => count > 0)
    .map(
      ([count, limit]) =>
        `${countOf(count, 'request was', 'requests were')} turned away today (UTC). The limit is ${limit} a minute.`,
    )
}

export const lastUsedWords = (
  { lastUsedAt }: Pick<WhiskersProjectKey, 'lastUsedAt'>,
  now = new Date(),
): string => (lastUsedAt ? `Last used ${formatAgo(lastUsedAt, now)}` : 'Never used')

/** A key something used today is not the same loss as one nothing ever used. */
export function keyDeletionWords(key: WhiskersProjectKey, now = new Date()): string {
  const { lastUsedAt, isEnabled } = key
  const last = `A deleted key cannot be brought back${isEnabled ? '; a disabled one can be enabled again' : ''}.`
  if (!lastUsedAt) return `Nothing ever sent with it. ${last}`
  const ago = formatAgo(lastUsedAt, now)
  if (!isEnabled) return `It was last used ${ago}, and is refused already. ${last}`
  return isReceiving(lastUsedAt, now)
    ? `It was used ${ago}, so something still sends with it, and will be refused from now on. ${last}`
    : `It was last used ${ago}. Anything that still has it is refused from now on. ${last}`
}

/** The ones that work first, each group oldest first. */
export const sortKeys = (keys: WhiskersProjectKey[]): WhiskersProjectKey[] =>
  [...keys].sort((a, b) => Number(b.isEnabled) - Number(a.isEnabled))

/** With several keys in use, the DSN on show says whose it is. */
export function dsnLabelOf(project: WhiskersProject): string {
  const [key, ...others] = project.keys.filter(({ isEnabled }) => isEnabled)
  return key && others.length > 0 ? `DSN of the key ${key.label}` : 'DSN'
}

/** Only a key that works can stop working. */
function keysStoppedBy({ keys }: WhiskersProject): string {
  const live = keys.filter(({ isEnabled }) => isEnabled).length
  if (live === 0) return ''
  if (live === 1) return 'Its client key stops working at once. '
  return `Its ${live} client keys stop working at once. `
}

export function projectDeletionWords(project: WhiskersProject): string {
  const issues = project.issues > 0 ? `its ${countOf(project.issues, 'issue')}, ` : ''
  return `${keysStoppedBy(project)}Everything it sent is deleted: ${issues}its events, logs, traces and releases, and what the team decided about them. Alert rules that watch nothing else go with it.`
}

/** The list and the sidebar stop naming a deleted project now, not after their next read. */
export function dropFromLists(queryClient: QueryClient, projectId: string): void {
  queryClient.setQueryData(whiskersProjectsQuery().queryKey, (projects) =>
    projects?.filter(({ id }) => id !== projectId),
  )
}

/** What a finished change says. Disabling the last key is the one that stops everything. */
export function keyChangeWords(change: KeyChange, isLastEnabled: boolean): string {
  if (change.kind === 'add') return `${change.label} added`
  if (change.kind === 'rename') return `Renamed to ${change.label}`
  if (change.kind === 'delete') return `${change.key.label} deleted`
  if (change.isEnabled) return `${change.key.label} enabled`
  return isLastEnabled
    ? `${change.key.label} disabled. Nothing this project sends is accepted now.`
    : `${change.key.label} disabled`
}

const KEY_FAILED: Record<KeyChange['kind'], string> = {
  add: 'Not added',
  rename: 'Not renamed',
  delete: 'Not deleted',
  enable: 'Not enabled',
}

export function keyFailureWords(change: KeyChange, error: unknown): string {
  const isDisabling = change.kind === 'enable' && !change.isEnabled
  return `${isDisabling ? 'Not disabled' : KEY_FAILED[change.kind]}: ${failureReason(error)}`
}
