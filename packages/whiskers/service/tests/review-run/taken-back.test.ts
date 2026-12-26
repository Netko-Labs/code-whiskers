import { beforeEach, describe, expect, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import {
  addition,
  allDone,
  allReviews,
  type FakePull,
  filesShown,
  found,
  grown,
  last,
  merged,
  model,
  openNow,
  readWith,
  said,
  useFakeWorld,
} from './support'

const LOG = 'src/log.ts'
const REFUND = 'src/refund.ts'
const ANYBODY = 'order.isPaid'
const ADMINS = 'user.isAdmin && order.isPaid'
const TEXT = 'text'
const DATED = 'new Date().toISOString(), text'

const fileOf = (path: string, ids: string, ...hunks: string[]) => `diff --git a/${path} b/${path}
index ${ids} 100644
--- a/${path}
+++ b/${path}
${hunks.join('')}`
const logged = (was: string, now: string) => `@@ -1,5 +1,5 @@
 export function log(text: string): void {
-  console.info(${was})
+  console.info(${now})
 }
 
 export function warn(text: string): void {
`
const WARNED = `@@ -3,5 +3,5 @@ export function log(text: string): void {
 }
 
 export function warn(text: string): void {
-  console.warn(text)
+  console.warn('warning', text)
 }
`
const guarded = (was: string, now: string) => `@@ -1,7 +1,7 @@
 import type { Order, User } from './types'
 
 export function canRefund(user: User, order: Order): boolean {
-  return ${was}
+  return ${now}
 }
 
 export function totalOf(order: Order): number {
`
const LABELLED = `@@ -9,7 +9,7 @@ export function totalOf(order: Order): number {
 }
 
 export function labelOf(order: Order): string {
-  return \`Order \${order.id}\`
+  return \`Order no. \${order.id}\`
 }
 
 export async function refund(user: User, order: Order) {
`
const CHARGED = `@@ -14,5 +14,5 @@ export function labelOf(order: Order): string {
 
 export async function refund(user: User, order: Order) {
   if (!canRefund(user, order)) return null
-  return null
+  return await charge(order, -totalOf(order))
 }
`

/** What git shows of a pull request that dates each log and lets nobody but admins refund. */
const LOGS = fileOf(LOG, 'ed9ab8a..e43b4be', logged(TEXT, DATED))
const REFUNDS = fileOf(REFUND, 'eb16c9d..54c1e7a', guarded(ANYBODY, ADMINS), CHARGED)
const UNGUARDED = fileOf(REFUND, 'eb16c9d..fe03a18', CHARGED)
/** And of its pushes. */
const GUARD_GONE = fileOf(REFUND, '54c1e7a..fe03a18', guarded(ADMINS, ANYBODY))
const LOG_GONE = fileOf(LOG, 'e43b4be..ed9ab8a', logged(DATED, TEXT))
const REFUND_GONE = fileOf(
  REFUND,
  '54c1e7a..eb16c9d',
  guarded(ADMINS, ANYBODY),
  CHARGED.replace(/^-(.+)\n\+(.+)/m, '-$2\n+$1'),
)

useFakeWorld()

describe('a part of the change that the author takes back', () => {
  let pull: FakePull

  beforeEach(async () => {
    pull = await readWith({ diff: LOGS + REFUNDS })
  })

  test('is read, though the pull request shows nothing there any more', async () => {
    model.findings = [found('refund', 4, { evidence: `return ${ANYBODY}` })]
    await merged(pull, 'b', GUARD_GONE, LOGS + UNGUARDED)
    await allDone()
    expect(filesShown().slice(1)).toEqual([[REFUND]])
    expect(model.prompts.at(-1)).toContain(`-  return ${ADMINS}`)
    expect(await last()).toMatchObject({ round: 2, verdict: 'request_changes' })
    expect(await openNow()).toEqual([`high ${REFUND}:4`])
    expect(said(pull)).toEqual(['DISMISSED a', 'CHANGES_REQUESTED b'])
  })

  test('is read where it was all that the pull request changed in that file', async () => {
    await merged(pull, 'b', LOG_GONE, REFUNDS)
    await allDone()
    expect(filesShown().slice(1)).toEqual([[LOG]])
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve', summary: 'Read it all.' })
  })

  test('is read where a conflict was solved with all that the base branch has', async () => {
    const theirs = fileOf(LOG, 'e43b4be..3c43448', logged(DATED, 'Date.now(), text'))
    await merged(pull, 'b', theirs + grown('else'), REFUNDS)
    await allDone()
    expect(filesShown().slice(1)).toEqual([[LOG]])
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })
  })

  test('is a round of theirs in a file that the base branch changed as well', async () => {
    const both = fileOf(REFUND, '54c1e7a..b409a6b', guarded(ADMINS, ANYBODY), LABELLED)
    const now = fileOf(REFUND, 'd1eb3ef..b409a6b', CHARGED)
    await merged(pull, 'b', both, LOGS + now)
    await allDone()
    expect(filesShown().slice(1)).toEqual([[REFUND]])
    expect((await last())?.summary).toStartWith('1 file read again that the base branch changed')
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })
  })

  test('holds the approval until its code is right, though the file has left the change', async () => {
    model.findings = [found('log', 2, { evidence: `console.info(${TEXT})` })]
    await merged(pull, 'b', LOG_GONE, REFUNDS)
    await allDone()
    model.findings = []
    await merged(pull, 'c', grown('else'), REFUNDS)
    await allDone()
    expect(model.questions).toHaveLength(1)
    expect(await openNow()).toEqual([`high ${LOG}:2`])
    expect(await last()).toMatchObject({ round: 2, verdict: 'request_changes' })
  })

  test('is read as well when an older review kept only where the hunks began', async () => {
    const files = {
      [LOG]: { from: 'ed9ab8a', to: 'e43b4be', starts: [1] },
      [REFUND]: { from: 'eb16c9d', to: '54c1e7a', starts: [1, 14] },
    }
    await db.update(reviewTable).set({ readChange: { fingerprint: 'older', files } })
    await merged(pull, 'b', GUARD_GONE, LOGS + UNGUARDED)
    await allDone()
    expect(filesShown().slice(1)).toEqual([[REFUND]])
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })
  })

  test('is not read when nothing is left of the pull request', async () => {
    await merged(pull, 'b', LOG_GONE + REFUND_GONE, '')
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve' })
  })
})

test('a part that the base branch took over is not read, nor what else that changed there', async () => {
  const pull = await readWith({ diff: LOGS + REFUNDS })
  await merged(pull, 'b', fileOf(LOG, 'e43b4be..d434dbd', WARNED), REFUNDS)
  await allDone()
  expect(model.prompts).toHaveLength(1)
  expect(await last()).toMatchObject({ round: 1, verdict: 'approve' })
})

test('a file that nobody reviews is taken out without another look', async () => {
  const lock = addition('one', 10).replaceAll('src/one.ts', 'bun.lock')
  const pull = await readWith({ diff: LOGS + lock })
  const back = lock
    .replace('10aaaaa..10bbbbb', '10bbbbb..10aaaaa')
    .replace('+  export', '-  export')
    .replace('-9,2 +9,3', '-9,3 +9,2')
  await merged(pull, 'b', back, LOGS)
  await allDone()
  expect(filesShown()).toEqual([[LOG]])
  expect((await allReviews()).map(({ round, verdict }) => [round, verdict])).toEqual([
    [1, 'approve'],
    [1, 'approve'],
  ])
})
