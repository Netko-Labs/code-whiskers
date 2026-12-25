import { beforeEach, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { FindingInsert } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { createFindings, reviseReview } from '../src/mutations'
import { getReview } from '../src/queries'
import { insertReview } from './support/reviews'

let id: string

beforeEach(async () => {
  await emptyTestDatabase(db)
  const pushed = { owner: 'acme', repo: 'shop', prNumber: 41, headSha: 'aaaaaaa1' }
  id = (await insertReview({ ...pushed, status: 'completed' })).id
})

const finding = (fingerprint: string, over: Partial<FindingInsert> = {}): FindingInsert => ({
  reviewId: id,
  fingerprint,
  file: 'src/cart.ts',
  line: 11,
  severity: 'high',
  category: 'bug',
  title: 'Totals skip the last item',
  body: 'Why.',
  ...over,
})
const stored = async () => (await getReview(id))?.findings.map(({ fingerprint }) => fingerprint)

test('a correction stores a finding once, named twice or stored already', async () => {
  await createFindings([finding('stored')])
  await reviseReview(id, {
    verdict: 'request_changes',
    answered: [],
    added: [finding('stored'), finding('new'), finding('new')],
  })
  expect((await stored())?.toSorted()).toEqual(['new', 'stored'])
})

test('a finding put back is read in its place, after the others of its file without a line', async () => {
  await createFindings([finding('second', { line: 40 }), finding('last', { file: 'src/tax.ts' })])
  const added = [finding('third', { line: null }), finding('first', { line: 7 })]
  await reviseReview(id, { verdict: 'request_changes', answered: [], added })
  expect(await stored()).toEqual(['first', 'second', 'third', 'last'])
})
