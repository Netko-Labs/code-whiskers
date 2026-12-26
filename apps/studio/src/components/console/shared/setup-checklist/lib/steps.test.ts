import { describe, expect, test } from 'bun:test'
import { GITHUB_APP_GUIDE_URL } from '../../worker-words'
import { setupStepsOf } from './steps'
import type { SetupProject, SetupSources } from './types'
import { setupProgressOf } from './utils'

const NOW = new Date('2026-12-24T12:00:00Z')
const HEARD: SetupProject = { id: '1', name: 'web', lastEventAt: NOW }
const SILENT: SetupProject = { id: '2', name: 'atlas', lastEventAt: null }

const DONE: SetupSources = {
  organizations: [{ login: 'acme' }],
  repositories: 6,
  reviewer: { problems: [], github: { app: null, webhooks: null } },
  reviews: { completedReviews: 3, inFlight: 0 },
  projects: [HEARD],
  destinations: [{ name: '#ops', lastDeliveredAt: NOW }],
  rules: [{ state: 'armed', destinationCount: 1 }],
  installUrl: 'https://github.com/apps/example/installations/new',
}

const stepsWith = (patch: SetupSources) => setupStepsOf({ ...DONE, ...patch })
const openWith = (patch: SetupSources) =>
  stepsWith(patch).filter((step) => step.isKnown && !step.isDone)
const nextWith = (patch: SetupSources) => openWith(patch)[0]

describe('the way from an empty instance to an alert', () => {
  test('has one step for each thing that has to work, in the order it is needed', () => {
    const nothing = setupStepsOf({
      organizations: [],
      repositories: 0,
      reviewer: { problems: ['add OPENAI_API_KEY in the AI reviewer settings'] },
      reviews: { completedReviews: 0, inFlight: 0 },
      projects: [],
      destinations: [],
      rules: [],
    })
    expect(nothing.map(({ step }) => step)).toEqual([
      'Connect GitHub',
      'Pick a reviewer and add its key',
      'Get a first review',
      'Create a project',
      'Send something from your app',
      'Add an alert destination',
      'See an alert arrive',
    ])
    expect(setupProgressOf(nothing)).toMatchObject({ done: 0, total: 7, isKnown: true })
    expect(setupProgressOf(stepsWith({}))).toMatchObject({ done: 7, total: 7, next: [] })
  })

  test('is not known to be open where nobody answered', () => {
    const away = { reviewer: undefined, reviews: undefined, projects: undefined }
    const progress = setupProgressOf(stepsWith(away))
    expect(progress).toMatchObject({ next: [], isKnown: false })
    const untold = { rules: undefined, destinations: undefined }
    expect(openWith(untold)).toEqual([])
    const namesOf = (patch: SetupSources) => stepsWith(patch).map(({ step }) => step)
    expect(namesOf(untold)).toEqual(namesOf({}))
    expect(openWith({ organizations: undefined })).toEqual([])
  })

  test('names what the worker lacks where it stands in the way', () => {
    const app = 'set GITHUB_APP_ID on the worker'
    const webhooks = 'set GITHUB_WEBHOOK_SECRET on the worker'
    const blocked = {
      repositories: 0,
      reviews: { completedReviews: 0, inFlight: 0 },
      reviewer: {
        problems: ['add OPENAI_API_KEY in the AI reviewer settings — reviews fail without it'],
        github: { app, webhooks },
      },
    }
    const [github, reviewer, review] = openWith(blocked)
    expect(github).toMatchObject({
      step: 'Connect GitHub',
      how: 'Set `GITHUB_APP_ID` on the worker.',
      link: { kind: 'external', href: GITHUB_APP_GUIDE_URL },
    })
    expect(reviewer?.how).toStartWith('Add `OPENAI_API_KEY` in the AI reviewer settings')
    expect(reviewer?.link).toMatchObject({ hash: 'ai-reviewer' })
    expect(review?.how).toStartWith('Set `GITHUB_WEBHOOK_SECRET` on the worker.')
  })
})

describe('connecting GitHub', () => {
  test('leads to GitHub while the App is nowhere, and to a sync when no repository came with it', () => {
    expect(nextWith({ organizations: [], repositories: 0 })).toMatchObject({
      action: 'Install the App',
      link: { kind: 'external' },
    })
    expect(nextWith({ repositories: 0 })).toMatchObject({
      how: expect.stringContaining('acme'),
      link: { path: '/console/repositories' },
    })
  })
})

describe('a first review', () => {
  const Refused = {
    id: 'r1',
    summary: 'the provider rejected the API key — check OPENAI_API_KEY in the AI reviewer settings',
  }
  const after = (
    completedReviews: number,
    inFlight = 0,
    failedReview: typeof Refused | undefined = undefined,
  ) => nextWith({ reviews: { completedReviews, inFlight }, failedReview })

  test('is one that finished: one under way is not there yet', () => {
    expect(after(0)?.how).toBe('Open a pull request where reviews are on, or push to one.')
    expect(after(0, 1, Refused)?.how).toBe('One is on its way.')
    expect(after(1)).toBeUndefined()
    expect(after(1, 0, Refused)).toBeUndefined()
  })

  test('that failed says why, and is the page to open', () => {
    expect(after(0, 0, { id: 'r1', summary: 'GitHub did not answer in time' })).toMatchObject({
      how: 'The last one failed. GitHub did not answer in time.',
      link: { kind: 'review', reviewId: 'r1' },
    })
  })

  test('that failed over the key or the model leads to where those are set', () => {
    expect(after(0, 0, Refused)).toMatchObject({
      how: 'The last one failed. The provider rejected the API key — check `OPENAI_API_KEY` in the AI reviewer settings. Then push again.',
      link: { kind: 'path', hash: 'ai-reviewer' },
    })
  })

  test('is not known from a worker that does not say how many finished', () => {
    const [, , review] = stepsWith({ reviews: { inFlight: 0 } })
    expect(review).toMatchObject({ isKnown: false, isDone: false })
  })
})

describe('sending something', () => {
  test('goes on with the project that is there and silent, not with another one', () => {
    expect(nextWith({ projects: [SILENT] })).toMatchObject({
      step: 'Send something from your app',
      how: expect.stringContaining('atlas'),
      link: { kind: 'project', projectId: '2' },
    })
  })

  test('is done by logs or traces as well as by an error, whatever else is silent', () => {
    expect(openWith({ projects: [SILENT, { ...SILENT, id: '3', lastLogAt: NOW }] })).toEqual([])
    expect(openWith({ projects: [{ ...SILENT, lastSpanAt: NOW }] })).toEqual([])
  })
})

describe('seeing an alert arrive', () => {
  const unproven = [{ name: '#ops', lastDeliveredAt: null }]

  test('takes a message that arrived, which a destination alone does not prove', () => {
    expect(nextWith({ destinations: unproven })).toMatchObject({
      step: 'See an alert arrive',
      how: expect.stringContaining('#ops a test message'),
      link: { path: '/console/alerts/destinations' },
    })
  })

  test('waits for a destination to send that message to', () => {
    expect(openWith({ destinations: [] }).map(({ how }) => how)).toEqual([
      expect.stringContaining('A Slack or Discord channel'),
      expect.stringMatching(/^Once there is a destination/),
    ])
  })

  test('and a rule that would tell someone', () => {
    const quiet = [
      { state: 'muted', destinationCount: 1 },
      { state: 'waiting', destinationCount: 0 },
      { state: 'armed', destinationCount: 0 },
    ] as const
    expect(nextWith({ rules: [...quiet] })).toMatchObject({
      step: 'See an alert arrive',
      link: { path: '/console/alerts' },
    })
  })
})
