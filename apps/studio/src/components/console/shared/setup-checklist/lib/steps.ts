import { formatNames } from '@/shared/format-names'
import { lastSignalAt } from '../../ring-state'
import { GITHUB_APP_GUIDE_URL, workerSentence } from '../../worker-words'
import { REVIEWER_SETTINGS } from './constants'
import type { SetupSources, SetupStep } from './types'
import { isAlerting } from './utils'

const GUIDE = {
  action: 'Open the guide',
  link: { kind: 'external', href: GITHUB_APP_GUIDE_URL },
} as const
const AI_REVIEWER = {
  action: 'Open the AI reviewer',
  link: { kind: 'path', path: '/console/settings/general', hash: 'ai-reviewer' },
} as const
const DESTINATIONS = {
  action: 'Open destinations',
  link: { kind: 'path', path: '/console/alerts/destinations' },
} as const

function githubStep({
  organizations,
  repositories,
  reviewer,
  installUrl,
}: SetupSources): SetupStep {
  const app = reviewer?.github?.app
  const base = {
    step: 'Connect GitHub',
    isKnown: !!app || (organizations !== undefined && repositories !== undefined),
    isDone: !app && !!repositories,
  }
  if (app) return { ...base, how: workerSentence(app), ...GUIDE }
  if (organizations?.length) {
    const names = formatNames(organizations.map(({ login }) => login))
    return {
      ...base,
      how: `The App is on ${names}, but no repository came with it. Sync, or give it one on GitHub.`,
      action: 'Open repositories',
      link: { kind: 'path', path: '/console/repositories' },
    }
  }
  return {
    ...base,
    how: 'Install the App on the accounts whose pull requests should be reviewed.',
    action: 'Install the App',
    link: installUrl
      ? { kind: 'external', href: installUrl }
      : { kind: 'path', path: '/console/settings/github' },
  }
}

function reviewerStep({ reviewer }: SetupSources): SetupStep {
  const problem = reviewer?.problems[0]
  return {
    step: 'Pick a reviewer and add its key',
    isKnown: reviewer !== undefined,
    isDone: reviewer !== undefined && !problem,
    how: problem
      ? `${workerSentence(problem)} Or pick another provider there.`
      : 'Choose who reads your pull requests, and paste its API key.',
    ...AI_REVIEWER,
  }
}

/** The reviewer's own words can go on for lines; the first one names the cause. */
function afterFailure({ id, summary }: NonNullable<SetupSources['failedReview']>) {
  const cause = summary?.split('\n')[0] || 'it does not say why'
  const how = `The last one failed. ${workerSentence(cause)}`
  if (cause.includes(REVIEWER_SETTINGS)) {
    return { how: `${how} Then push again.`, ...AI_REVIEWER }
  }
  return { how, action: 'Open the review', link: { kind: 'review', reviewId: id } } as const
}

function reviewStep({ reviews, failedReview, reviewer }: SetupSources): SetupStep {
  const webhooks = reviewer?.github?.webhooks
  const base = {
    step: 'Get a first review',
    isKnown: reviews?.completedReviews !== undefined,
    isDone: !!reviews?.completedReviews,
  }
  if (webhooks) {
    return { ...base, how: `${workerSentence(webhooks)} Until then no push is heard.`, ...GUIDE }
  }
  if (failedReview && !reviews?.inFlight) return { ...base, ...afterFailure(failedReview) }
  return {
    ...base,
    how: reviews?.inFlight
      ? 'One is on its way.'
      : 'Open a pull request in a watched repository, or push to one.',
    action: 'Open pull requests',
    link: { kind: 'path', path: '/console/pull-requests' },
  }
}

function projectSteps({ projects }: SetupSources): SetupStep[] {
  const silent = projects?.find((project) => !lastSignalAt(project))
  const newProject = {
    action: 'New project',
    link: { kind: 'path', path: '/console/projects/new' },
  } as const
  return [
    {
      step: 'Create a project',
      isKnown: projects !== undefined,
      isDone: !!projects?.length,
      how: 'One app, one project: its errors, logs and traces land there.',
      ...newProject,
    },
    {
      step: 'Send something from your app',
      isKnown: projects !== undefined,
      isDone: !!projects?.some((project) => lastSignalAt(project)),
      ...(silent
        ? {
            how: `${silent.name} has heard nothing from its app yet. Copy its steps and run it.`,
            action: 'Open its steps',
            link: { kind: 'project', projectId: silent.id },
          }
        : { how: 'A project has the steps to copy, for errors, logs or traces.', ...newProject }),
    },
  ]
}

function alertSteps({ destinations, rules }: SetupSources): SetupStep[] {
  const untold = destinations?.find((destination) => !destination.lastDeliveredAt)
  const isTold = !!destinations?.some((destination) => destination.lastDeliveredAt)
  const isArmed = !!rules?.some(isAlerting)
  return [
    {
      step: 'Add an alert destination',
      isKnown: destinations !== undefined,
      isDone: !!destinations?.length,
      how: 'A Slack or Discord channel, or any HTTPS address. Rules that wait for one start with it.',
      ...DESTINATIONS,
    },
    {
      step: 'See an alert arrive',
      isKnown: destinations !== undefined && rules !== undefined,
      isDone: isTold && isArmed,
      ...(destinations?.length && !isArmed
        ? {
            how: 'No alert rule would tell anyone yet. Turn one on, or write one.',
            action: 'Open alert rules',
            link: { kind: 'path', path: '/console/alerts' },
          }
        : {
            how: untold
              ? `Send ${untold.name} a test message: it goes the way an alert does.`
              : 'Once there is a destination, send it a test message: it goes the way an alert does.',
            ...DESTINATIONS,
          }),
    },
  ]
}

/** From an empty instance to an alert that arrives, each step done when the thing works. */
export function setupStepsOf(sources: SetupSources): SetupStep[] {
  return [
    githubStep(sources),
    reviewerStep(sources),
    reviewStep(sources),
    ...projectSteps(sources),
    ...alertSteps(sources),
  ]
}
