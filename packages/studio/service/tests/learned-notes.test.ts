import { beforeEach, expect, test } from 'bun:test'
import { memoryNote } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { learnMemoryNote } from '../src/mutations'
import { seedCheckout } from './shared/mcp-client'

const learn = (paths: string[], sha: string) =>
  learnMemoryNote({
    repo: 'acme-labs/checkout',
    kind: 'lesson',
    body: 'The OTP has no owner (a real high bug here)',
    paths,
    source: 'fix',
    sourceUrl: `https://github.com/acme-labs/checkout/pull/4/commits/${sha}`,
    actor: 'whiskers',
  })

beforeEach(seedCheckout)

test('the same lesson twice is one note, and the same bug in another file its own', async () => {
  const first = await learn(['src/otp.ts'], 'aaaaaaa1')
  expect(await learn(['src/otp.ts'], 'bbbbbbb2')).toEqual(first)
  expect(await learn(['src/sms.ts'], 'ccccccc3')).not.toEqual(first)
  const notes = await db.select({ paths: memoryNote.paths }).from(memoryNote)
  expect(notes.flatMap(({ paths }) => paths).toSorted()).toEqual(['src/otp.ts', 'src/sms.ts'])
})

test('the files of a lesson count in any order, and only the same ones', async () => {
  const both = await learn(['src/otp.ts', 'src/sms.ts'], 'aaaaaaa1')
  expect(await learn(['src/sms.ts', 'src/otp.ts'], 'bbbbbbb2')).toEqual(both)
  expect(await learn(['src/otp.ts'], 'ccccccc3')).not.toEqual(both)
  expect(await db.$count(memoryNote)).toBe(2)
})
