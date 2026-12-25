import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { projectTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { alertOnRevisedReview, getRuleProjects, runAlertPass } from '../src/alerts'
import { createProject, updateProject } from '../src/mutations'
import { getProjects } from '../src/queries'
import {
  addEvent,
  addIssue,
  addProject,
  addPullRequest,
  addReview,
  ago,
  HOUR,
  MIN,
  NOW,
  rule,
} from './support/alerts'
import { startFakeStudio } from './support/studio'

const studio = startFakeStudio()

afterAll(() => studio.stop())

beforeEach(async () => {
  studio.reset()
  await emptyTestDatabase(db)
  await addProject()
})

describe('a pass', () => {
  test('tells studio about each subject, with a link into the console, then moves the cursor', async () => {
    const id = await addIssue()
    await addEvent(id, {})
    studio.rules = [rule({ id: 'new' }), rule({ id: 'other', projectIds: ['2'] })]
    await runAlertPass(NOW)
    expect(studio.posts).toEqual([
      {
        path: 'alert-rules/new/fire',
        body: {
          title: 'New issue in shop-1',
          text: 'TypeError: boom\nproduction',
          trigger: 'new_issue',
          subject: { kind: 'issue', ref: id },
          projectId: '1',
          url: `${whiskersEnvConfig.app.webBaseUrl}/console/issues/${id}`,
        },
      },
      {
        path: 'alert-rules/evaluated',
        body: { ids: ['new', 'other'], at: NOW.toISOString() },
      },
    ])
  })

  test('leaves the cursor where it was when studio missed a firing', async () => {
    await addEvent(await addIssue(), {})
    studio.rules = [rule({ id: 'new' })]
    studio.refused = ['alert-rules/new/fire']
    await runAlertPass(NOW)
    expect(studio.paths()).toEqual(['alert-rules/new/fire'])
  })

  test('goes on after a rule that cannot be read, whose cursor stays', async () => {
    await addEvent(await addIssue(), {})
    studio.rules = [rule({ id: 'broken', release: '1.0\u0000' }), rule({ id: 'fine' })]
    await runAlertPass(NOW)
    expect(studio.posts.map(({ path, body }) => [path, body.ids])).toEqual([
      ['alert-rules/fine/fire', undefined],
      ['alert-rules/evaluated', ['fine']],
    ])
  })

  test('says when a firing rule went quiet', async () => {
    studio.rules = [rule({ id: 'rate', triggers: ['error_rate'], state: 'firing', threshold: 5 })]
    await runAlertPass(new Date(NOW.getTime() + MIN))
    expect(studio.paths()).toEqual(['alert-rules/rate/quiet', 'alert-rules/evaluated'])
  })
})

describe('a decision that clears a pull request without a push', () => {
  const ready = (patch = {}) => rule({ id: 'ready', triggers: ['mergeable'], ...patch })
  /** Round 1 was mergeable too: what counts is that round 2 was not until now. */
  async function clearLastFinding() {
    await addReview({ loopVerdict: 'mergeable', completedAt: ago(3 * HOUR) })
    const id = await addReview({ loopVerdict: 'needs_changes', round: 2, completedAt: ago(HOUR) })
    await db.update(reviewTable).set({ loopVerdict: 'mergeable' }).where(eq(reviewTable.id, id))
    return id
  }

  test('is told at once, and only to the rules that wait for it', async () => {
    const id = await clearLastFinding()
    studio.rules = [ready(), ready({ id: 'theirs', owner: 'netko' }), rule({ id: 'issues' })]
    await alertOnRevisedReview(id, NOW)
    expect(studio.posts).toEqual([
      {
        path: 'alert-rules/ready/fire',
        body: {
          title: 'Ready to merge: acme/shop#7',
          text: 'Retry webhooks\nRound 2 · nothing blocks',
          trigger: 'mergeable',
          subject: { kind: 'review', ref: id },
          projectId: null,
          url: 'https://github.com/acme/shop/pull/7',
        },
      },
    ])
  })

  test('is no news once it is merged, or while the verdict is another one', async () => {
    const id = await clearLastFinding()
    studio.rules = [rule({ triggers: ['needs_human'] })]
    await alertOnRevisedReview(id, NOW)
    studio.rules = [ready()]
    await addPullRequest('merged')
    await alertOnRevisedReview(id, NOW)
    expect(studio.posts).toEqual([])
  })
})

describe('what studio hears about projects', () => {
  const told = async (posts: number) => {
    for (let wait = 0; wait < 100 && studio.posts.length < posts; wait += 1) await Bun.sleep(5)
    return studio.posts
  }

  test('a new one, and a new repository link with the one before it', async () => {
    const { id } = await createProject('Payments')
    expect(await told(1)).toEqual([
      { path: 'projects/created', body: { projectId: id, name: 'Payments', repository: null } },
    ])

    await updateProject(id, { repository: 'acme/payments' })
    await updateProject(id, { repository: 'netko/payments' })
    await updateProject(id, { repository: null })
    const payments = { projectId: id, name: 'Payments' }
    expect((await told(4)).slice(1).map(({ body }) => body)).toEqual([
      { ...payments, repository: 'acme/payments', previousRepository: null },
      { ...payments, repository: 'netko/payments', previousRepository: 'acme/payments' },
      { ...payments, repository: null, previousRepository: 'netko/payments' },
    ])
  })

  test('nothing when the link stays the same', async () => {
    await updateProject('1', { name: 'Shop' })
    await updateProject('1', { repository: 'acme/shop' })
    await updateProject('1', { repository: 'acme/till' })
    const moved = { repository: 'acme/till', previousRepository: 'acme/shop' }
    expect(await told(1)).toEqual([
      { path: 'projects/created', body: { projectId: '1', name: 'Shop', ...moved } },
    ])
  })

  test('which ones exist, and who owns them', async () => {
    await addProject('2', null)
    expect(await getRuleProjects()).toEqual([
      {
        projectId: '1',
        name: 'shop-1',
        repository: 'acme/shop',
        createdAt: expect.any(Date),
        linkedAt: null,
      },
      {
        projectId: '2',
        name: 'shop-2',
        repository: null,
        createdAt: expect.any(Date),
        linkedAt: null,
      },
    ])
  })

  test('in one order, also when they were made in the same moment', async () => {
    await addProject('3', null)
    await addProject('2', null)
    await db.update(projectTable).set({ createdAt: NOW })
    const told = await getRuleProjects()
    expect(told.map(({ projectId }) => projectId)).toEqual(['1', '2', '3'])
    expect((await getProjects()).map(({ id }) => id)).toEqual(['1', '2', '3'])
  })

  test('and since when, once a link is not the first one', async () => {
    await updateProject('1', { name: 'Shop', repository: 'acme/shop' })
    expect(await getRuleProjects()).toMatchObject([{ name: 'Shop', linkedAt: null }])
    const before = Date.now()
    await updateProject('1', { repository: 'netko/shop' })
    const [moved] = await getRuleProjects()
    expect(moved?.linkedAt?.getTime()).toBeGreaterThanOrEqual(before)

    await updateProject('1', { name: 'Shop again' })
    expect(await getRuleProjects()).toMatchObject([{ linkedAt: moved?.linkedAt }])
  })
})
