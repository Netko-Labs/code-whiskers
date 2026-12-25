import { countOf } from '@/components/shared/stats'
import {
  type ApiKey,
  destinationTrouble,
  type InstanceReviewer,
  type Integration,
  type Organization,
  type Repository,
} from '@/integrations/studio-api'
import type {
  WhiskersLatestTelemetry,
  WhiskersProject,
  WhiskersService,
} from '@/integrations/whiskers'
import { answerOf } from '../../alerts/shared/firing-list'
import { listed } from '../../alerts/shared/rule-copy'
import { isUnanswered } from '../../shared/failed-reads'
import { destinationRing, lastSignalAt, type RingSpec } from '../../shared/ring-state'
import { workerSentence } from '../../shared/worker-words'
import type { Connection, ConnectionEntry, ConnectionRead, ConnectionSummary } from './types'

const CLOSED: RingSpec = { state: 'closed', tone: 'neutral', label: 'Connected' }
const NOT_CONNECTED: RingSpec = { state: 'open', tone: 'neutral', label: 'Not connected' }
const NOT_USED: RingSpec = { state: 'open', tone: 'neutral', label: 'Not used yet' }

function latest(verb: string, dates: (Date | null)[]): Connection['seen'] {
  const known = dates.filter((date) => date !== null)
  if (known.length === 0) return null
  return { verb, at: new Date(Math.max(...known.map((date) => date.getTime()))) }
}

/**
 * A read that failed is unknown, never "not connected"; one that failed after it loaded keeps its line.
 * An answer kept from the organization picked before says nothing about this one.
 */
export function entryOf(
  name: string,
  reads: ConnectionRead[],
  connection: () => Connection,
): ConnectionEntry {
  const isFailed = (read: ConnectionRead) => read.data === undefined && !isUnanswered(read)
  const isAwaited = (read: ConnectionRead) => isUnanswered(read) || read.isPlaceholderData
  if (reads.some(isFailed)) return { name, status: 'failed' }
  if (reads.some(isAwaited)) return { name, status: 'loading' }
  return { name, status: 'ready', ...connection() }
}

/** What the header says of them all: what is broken first, and no count before every one is known. */
export function summaryOf(entries: ConnectionEntry[]): ConnectionSummary | null {
  const known = entries.filter((entry) => entry.status === 'ready')
  const failing = known.filter(({ ring }) => ring.state === 'broken').length
  if (failing > 0) return { text: `${failing} failing`, isTrouble: true }
  if (known.length < entries.length) return null
  const connected = known.filter(({ isConnected }) => isConnected).length
  return { text: `${connected} of ${entries.length} connected`, isTrouble: false }
}

/** Everything else hangs off GitHub, so being without it is the one gap that warns. */
export function githubConnection(
  orgs: Organization[],
  repositories: Repository[],
  installUrl: string | undefined,
  trouble?: InstanceReviewer['github'],
): Connection {
  const seen = latest(
    'synced',
    orgs.map((org) => org.syncedAt),
  )
  const settings = { label: 'GitHub settings', to: '/console/settings/github' as const }
  const cause = trouble?.app ?? trouble?.webhooks
  if (cause) {
    const what = trouble?.app ? 'Whiskers cannot act on it' : 'Its webhooks are turned away'
    return {
      isConnected: false,
      ring: { state: 'broken', tone: 'error', label: what },
      state: null,
      trouble: what,
      remedy: workerSentence(cause),
      seen,
      link: settings,
    }
  }
  if (orgs.length === 0) {
    const step = { label: 'Connect GitHub', isStep: true }
    return {
      isConnected: false,
      ring: { ...NOT_CONNECTED, tone: 'warning' },
      state: 'Pull requests, repositories and members come in through its GitHub App.',
      seen: null,
      link: installUrl
        ? { ...step, href: installUrl }
        : { ...step, to: '/console/settings/github' },
    }
  }
  const owners = listed(
    orgs.map((org) => org.login),
    'and',
  )
  const watched = repositories.filter((repository) => repository.isWatched).length
  const total = countOf(repositories.length, 'repository', 'repositories')
  if (watched === 0) {
    return {
      isConnected: false,
      ring: { state: 'open', tone: 'warning', label: 'Nothing reviewed' },
      state:
        repositories.length === 0
          ? `${owners} · no repository is shared with the App`
          : `${owners} · ${total}, none of them reviewed`,
      seen,
      link: { label: 'Choose repositories', to: '/console/repositories', isStep: true },
    }
  }
  return {
    isConnected: true,
    ring: CLOSED,
    state: `${owners} · reviews pull requests in ${watched} of ${total}`,
    seen,
    link: settings,
  }
}

/** A project without an enabled key turns every event away, however lively it was before. */
export function errorsConnection(projects: WhiskersProject[]): Connection {
  if (projects.length === 0) {
    return {
      isConnected: false,
      ring: NOT_CONNECTED,
      state: 'A project gives you a DSN that any Sentry SDK takes.',
      seen: null,
      link: { label: 'Set up a project', to: '/console/projects/new', isStep: true },
    }
  }
  const names = (list: WhiskersProject[]) =>
    listed(
      list.map((project) => project.name),
      'and',
    )
  const closed = projects.filter((project) => !project.keys.some((key) => key.isEnabled))
  const heard = projects.filter((project) => project.lastEventAt)
  // One that sends logs and traces works without an SDK, so nobody waits for its errors.
  const silent = projects.filter((project) => !lastSignalAt(project))
  const expected = heard.length + silent.length
  const total = countOf(expected, 'project')
  const base = {
    isConnected: heard.length > 0,
    seen: latest(
      'last event',
      projects.map((project) => project.lastEventAt),
    ),
    link: { label: 'Projects', to: '/console/projects' as const },
  }
  if (closed.length > 0) {
    return {
      ...base,
      ring: { state: 'broken', tone: 'warning', label: 'Events turned away' },
      state: null,
      trouble: `${names(closed)} ${closed.length === 1 ? 'turns' : 'turn'} every event away: no key is enabled`,
    }
  }
  if (expected === 0) {
    return {
      ...base,
      ring: NOT_USED,
      state: `No errors from ${names(projects)}, only logs and traces`,
    }
  }
  if (heard.length === 0) {
    return { ...base, ring: NOT_USED, state: `Waiting for a first event from ${names(silent)}` }
  }
  if (silent.length === 0) return { ...base, ring: CLOSED, state: `${total}: ${names(heard)}` }
  return {
    ...base,
    ring: {
      state: 'progress',
      value: heard.length / expected,
      tone: 'neutral',
      label: `${heard.length} of ${expected} connected`,
    },
    state: `${heard.length} of ${total} · waiting for a first event from ${names(silent)}`,
  }
}

/**
 * `services` are those of the last day; `heard` is over everything, so without it nothing was ever
 * sent. It goes by what arrived last, which an exporter that lags can make older than the newest.
 */
export function telemetryConnection(
  services: WhiskersService[],
  heard: WhiskersLatestTelemetry | undefined,
): Connection {
  const seen = latest('last seen', [
    heard?.lastLogAt ?? null,
    heard?.lastSpanAt ?? null,
    ...services.map((service) => service.lastSeen),
  ])
  if (!seen) {
    return {
      isConnected: false,
      ring: NOT_CONNECTED,
      state: 'Any OpenTelemetry exporter can send logs and traces here.',
      seen,
      link: { label: 'Set it up', to: '/console/services', isStep: true },
    }
  }
  const link = { label: 'Services', to: '/console/services' as const }
  if (services.length === 0) {
    const ring: RingSpec = { state: 'open', tone: 'neutral', label: 'Quiet' }
    return { isConnected: true, ring, state: 'Nothing in the last 24 hours', seen, link }
  }
  const names = services.map((service) => service.service).sort()
  return {
    isConnected: true,
    ring: CLOSED,
    state: `${countOf(services.length, 'service')} in the last 24 hours: ${listed(names, 'and')}`,
    seen,
    link,
  }
}

export function destinationsConnection(
  destinations: Integration[],
  hasOrganization: boolean,
): Connection {
  const page = { label: 'Destinations', to: '/console/alerts/destinations' as const }
  if (destinations.length === 0 && !hasOrganization) {
    return {
      isConnected: false,
      ring: NOT_CONNECTED,
      state: 'Each belongs to an organization, so GitHub comes first.',
      seen: null,
      link: page,
    }
  }
  if (destinations.length === 0) {
    return {
      isConnected: false,
      ring: NOT_CONNECTED,
      state: 'Alerts reach nobody until there is a Slack or Discord channel, or an HTTPS address.',
      seen: null,
      link: { ...page, label: 'Add a destination', isStep: true },
    }
  }
  const failing = destinations.filter(destinationTrouble)
  const [first] = failing
  const base = {
    isConnected: failing.length < destinations.length,
    seen: latest(
      'last delivery',
      destinations.map((destination) => destination.lastDeliveredAt),
    ),
    link: page,
  }
  if (!first) {
    const names = destinations.map((destination) => destination.name)
    return { ...base, ring: base.seen ? CLOSED : NOT_USED, state: listed(names, 'and') }
  }
  return {
    ...base,
    ring: destinationRing(first),
    state: destinations.length > 1 ? `${failing.length} of ${destinations.length} failing` : null,
    trouble: answerOf(first.name, destinationTrouble(first)),
  }
}

/** Keys are personal, so this can only speak for the reader's own. */
export function agentsConnection(keys: ApiKey[]): Connection {
  const live = keys.filter((key) => key.scope === 'loop' && !key.revokedAt)
  if (live.length === 0) {
    return {
      isConnected: false,
      ring: NOT_CONNECTED,
      state: 'With a review loop key, a coding agent reads findings and answers them over MCP.',
      seen: null,
      link: { label: 'Create a key', to: '/console/settings/api-keys', isStep: true },
    }
  }
  const seen = latest(
    'last used',
    live.map((key) => key.lastUsedAt),
  )
  const names = listed(
    live.map((key) => key.name),
    'and',
  )
  return {
    isConnected: seen !== null,
    ring: seen ? CLOSED : NOT_USED,
    state: `${countOf(live.length, 'review loop key')} of yours: ${names}`,
    seen,
    link: { label: 'API keys', to: '/console/settings/api-keys' },
  }
}
