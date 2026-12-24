import { beforeEach, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { createFindings, reviseReview } from '../src/mutations'
import { getReview } from '../src/queries'
import { insertReview } from './support/reviews'

beforeEach(async () => await emptyTestDatabase(db))

test('a correction stores a finding once, named twice or stored already', async () => {
  const { id } = await insertReview({
    owner: 'acme',
    repo: 'shop',
    prNumber: 41,
    headSha: 'aaaaaaa1',
    status: 'completed',
  })
  const finding = (fingerprint: string) => ({
    reviewId: id,
    fingerprint,
    file: 'src/cart.ts',
    line: 11,
    severity: 'high' as const,
    category: 'bug' as const,
    title: 'Totals skip the last item',
    body: 'Why.',
  })
  await createFindings([finding('stored')])
  await reviseReview(id, {
    verdict: 'request_changes',
    removed: [],
    added: [finding('stored'), finding('new'), finding('new')],
  })
  const stored = (await getReview(id))?.findings.map(({ fingerprint }) => fingerprint)
  expect(stored?.toSorted()).toEqual(['new', 'stored'])
})
