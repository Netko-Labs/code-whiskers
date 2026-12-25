import { expect, test } from 'bun:test'
import { renderPage, wordsOf } from '@/shared/render-page'
import type { ActivityFeed } from '../lib'
import { OverviewActivity } from './overview-activity'

const EMPTY: ActivityFeed = { entries: [], isLoading: false, missing: [], retry: () => {} }
const FIRST_RUN = 'Reviews, resolves and regressions show up here as they happen.'

const wordsWith = async (feed: Partial<ActivityFeed>, isWorkerSilent = false) =>
  wordsOf(
    await renderPage(<OverviewActivity {...{ feed: { ...EMPTY, ...feed }, isWorkerSilent }} />),
  )

test('nothing yet is said when everything was read', async () => {
  expect(await wordsWith({})).toContain(FIRST_RUN)
  const words = await wordsWith({ missing: ['reviews'] })
  expect(words).toContain('The latest reviews did not load.')
  expect(words).not.toContain(FIRST_RUN)
})

test('with the worker silent it is not known, and the headline has said so', async () => {
  expect(await wordsWith({ missing: ['reviews'] }, true)).not.toContain('Activity')
  expect(await wordsWith({ missing: ['reviews', 'decisions'] }, true)).toContain(
    'The latest decisions did not load.',
  )
})
