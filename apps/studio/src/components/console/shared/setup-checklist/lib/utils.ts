import type { AlertRule } from '@/integrations/alerts-api'
import { NEXT_STEPS_SHOWN } from './constants'
import type { SetupProgress, SetupSources, SetupStep } from './types'

const doneIf = (count: number | undefined) => ({ isKnown: count !== undefined, isDone: !!count })

/** What a self-hosted instance still needs, read from what each source already holds. */
export function setupStepsOf(sources: SetupSources): SetupStep[] {
  const { stores, installUrl } = sources
  const rowsIn = (...tables: string[]) =>
    stores
      ?.filter((store) => tables.includes(store.table))
      .reduce((total, store) => total + store.rows, 0)
  return [
    {
      step: 'Install the GitHub App',
      ...doneIf(sources.organizations),
      how: 'Install it on the organizations whose pull requests should be reviewed.',
      action: 'Install the App',
      link: installUrl ? { kind: 'external', href: installUrl } : null,
    },
    {
      step: 'Sync repositories',
      ...doneIf(sources.repositories),
      how: 'Sync from GitHub, then choose which repositories are reviewed.',
      action: 'Open repositories',
      link: { kind: 'path', path: '/console/repositories' },
    },
    {
      step: 'Get a first review',
      ...doneIf(rowsIn('review')),
      how: 'Open or push to a pull request in a watched repository.',
      action: 'Open pull requests',
      link: { kind: 'path', path: '/console/pull-requests' },
    },
    {
      step: 'Create an error-ingest project',
      ...doneIf(rowsIn('project')),
      how: 'Pick a platform, get a DSN and a snippet with it filled in.',
      action: 'Create a project',
      link: { kind: 'path', path: '/console/projects/new' },
    },
    {
      step: 'Receive a first error',
      ...doneIf(rowsIn('event')),
      how: 'Throw something in an app that has the DSN, or send a test event.',
      action: 'Open issues',
      link: { kind: 'path', path: '/console/issues' },
    },
    {
      step: 'Send logs or traces',
      ...doneIf(rowsIn('log_line', 'span')),
      how: 'Point an OTLP exporter at /otlp with http/json and the project key.',
      action: 'Open live logs',
      link: { kind: 'path', path: '/console/live-logs' },
    },
    {
      step: 'Add an alert destination',
      ...doneIf(sources.destinations),
      how: 'Slack, Discord or any HTTPS endpoint.',
      action: 'Open destinations',
      link: { kind: 'path', path: '/console/alerts/destinations' },
    },
    {
      step: 'Arm an alert rule',
      ...doneIf(sources.rules),
      how: 'Write one, or start from a template.',
      action: 'Open alerts',
      link: { kind: 'path', path: '/console/alerts' },
    },
    {
      step: 'Teach Whiskers one thing',
      ...doneIf(sources.notes),
      how: 'Optional: a rule, a thing not to flag, or how the code works.',
      action: 'Open memory',
      link: { kind: 'path', path: '/console/memory' },
    },
  ]
}

export function setupProgressOf(steps: SetupStep[]): SetupProgress {
  const done = steps.filter((step) => step.isDone).length
  return {
    done,
    total: steps.length,
    percent: steps.length ? Math.round((done / steps.length) * 100) : 0,
    next: steps.filter((step) => step.isKnown && !step.isDone).slice(0, NEXT_STEPS_SHOWN),
    isKnown: steps.every((step) => step.isKnown),
  }
}

/** Would really reach someone: a muted rule does not count, nor does one with nobody to tell. */
export function isAlerting(rule: Pick<AlertRule, 'state' | 'destinationCount'>): boolean {
  return rule.state !== 'muted' && rule.destinationCount !== 0
}
