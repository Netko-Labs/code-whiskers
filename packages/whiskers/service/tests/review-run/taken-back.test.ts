import { beforeEach, describe, expect, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import {
  addition,
  allDone,
  allReviews,
  committed,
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
const MOVED = 'src/refunds.ts'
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

const named = (from: string, to: string) =>
  `diff --git a/${from} b/${to}\nsimilarity index 100%\nrename from ${from}\nrename to ${to}\n`
const gone = (path: string) => `diff --git a/${path} b/${path}
deleted file mode 100644
index eb16c9d..0000000
--- a/${path}
+++ /dev/null
@@ -1,1 +0,0 @@
-export const canRefund = () => false
`
const added = (path: string) => `diff --git a/${path} b/${path}
new file mode 100644
index 0000000..eb16c9d
--- /dev/null
+++ b/${path}
@@ -0,0 +1,1 @@
+export const canRefund = () => false
`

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
    const label = LABELLED.replace('+9,7', '+9,8').replace('+  return', '+  // Receipt\n+  return')
    const both = fileOf(REFUND, '54c1e7a..b409a6b', guarded(ADMINS, ANYBODY), label)
    const now = fileOf(REFUND, 'd1eb3ef..b409a6b', CHARGED.replaceAll('14,5', '15,5'))
    await merged(pull, 'b', both, LOGS + now)
    await allDone()
    const asked = model.prompts.at(-1)
    expect(asked).toContain('@@ -15,5 +15,5 @@')
    expect(asked).toContain('+  return await charge(order, -totalOf(order))')
    expect(asked).toContain(`-  return ${ADMINS}`)
    expect(asked).toContain(`+  return ${ANYBODY}`)
    expect(asked).not.toContain('Order no.')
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

describe('a push without a merge is read for all that it changes', () => {
  test('and so for what it takes back of a change that the last review did not note', async () => {
    const pull = await readWith({ diff: LOGS + REFUNDS })
    await db.update(reviewTable).set({ readChange: null })
    await committed(pull, 'b', GUARD_GONE, LOGS + UNGUARDED)
    await allDone()
    expect(filesShown().slice(1)).toEqual([[REFUND]])
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })
  })

  test('and so for the name that a file gets back', async () => {
    const pull = await readWith({ diff: LOGS + named(REFUND, MOVED) })
    await committed(pull, 'b', named(MOVED, REFUND), LOGS)
    await allDone()
    expect(model.prompts.at(-1)).toContain(`rename to ${REFUND}`)
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })
  })

  test('and so is what the pull request shows since its base branch was written anew', async () => {
    const pull = await readWith({ diff: LOGS })
    await committed(pull, 'b', REFUNDS, LOGS + REFUNDS + addition('below', 10))
    await allDone()
    expect(filesShown().slice(1)).toEqual([[REFUND, 'src/below.ts']])
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })
  })

  test('and none of it is said to come from the base branch', async () => {
    const pull = await readWith({ diff: LOGS + named(REFUND, MOVED) })
    await committed(pull, 'b', gone(MOVED), LOGS + gone(REFUND))
    await allDone()
    expect(filesShown().slice(1)).toEqual([[MOVED, REFUND]])
    expect(await last()).toMatchObject({ round: 2, summary: 'Read it all.' })
  })

  test('also a file that began as empty as one that was read, once its base was written anew', async () => {
    const filled = (path: string) =>
      fileOf(path, 'e69de29..eb16c9d', '@@ -0,0 +1,1 @@\n+export const canRefund = () => false\n')
    const read = LOGS + filled('api/__init__.py')
    const pull = await readWith({ diff: read })
    await committed(pull, 'b', REFUNDS, read + REFUNDS + filled('app/__init__.py'))
    await allDone()
    expect(filesShown().slice(1)).toEqual([[REFUND, 'app/__init__.py']])
    expect((await last())?.summary).toStartWith('1 file read again that the base branch changed')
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

describe('a file that the author deletes beside a merge is read', () => {
  test('though the pull request shows its copy as renamed', async () => {
    const pull = await readWith({ diff: LOGS + added(MOVED) })
    await merged(pull, 'b', gone(REFUND) + grown('else'), LOGS + named(REFUND, MOVED))
    await allDone()
    expect(filesShown().slice(1)).toEqual([[REFUND]])
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve', summary: 'Read it all.' })
  })

  test('though the base branch brings one that git takes for it', async () => {
    const pull = await readWith({ diff: LOGS + added(REFUND) })
    await merged(pull, 'b', named(REFUND, 'src/theirs.ts'), LOGS)
    await allDone()
    expect(filesShown().slice(1)).toEqual([[REFUND]])
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve', summary: 'Read it all.' })
  })
})
