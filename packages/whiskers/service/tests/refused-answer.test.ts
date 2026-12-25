import { afterEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { CART_DIFF, SKIPS } from './support/cart'
import { refuseCalls } from './support/github'
import { fakeMentionModel } from './support/model'
import { openPullRequest } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { scan } from './support/scan'
import { commentIdOf } from './support/threads'

afterEach(() => mock.restore())

test('😕 asks the model three times at most when GitHub takes none of the answers', async () => {
  await emptyTestDatabase(db)
  const pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
  const asked = fakeMentionModel(() => 'The first item is a header.')
  await refuseCalls((route) => route.endsWith('/replies'), 403)
  const finding = commentIdOf(pull.threads[0]?.root.nodes[0]?.url ?? '')
  pull.reacted.push({ on: finding, content: 'confused', by: 'ana' })
  for (let minute = 0; minute < 5; minute += 1) await scan().catch(() => null)
  expect(asked).toHaveLength(3)
})
