import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { endReviews } from './review-run/support'
import { nameOf } from './support/cart'
import { contract } from './support/contract'
import { deliverAndWait } from './support/deliver'
import { inFile } from './support/diff'
import { openPullRequest, type PullRequest } from './support/pull-request'
import { ruleOn } from './support/rulings'

const FILE = 'src/people.ts'
const unawaited = (name: string, line: number): LlmFinding => ({
  file: FILE,
  line,
  severity: 'high',
  category: 'bug',
  title: `Missing await on \`${name}\``,
  body: 'Nobody hears of its error.',
  suggestion: null,
  evidence: `${name}(row)`,
  doneWhen: `\`${name}\` is awaited`,
})
const USER = unawaited('saveUser', 11)
const ORDER = unawaited('saveOrder', 61)
const hunk = (line: number, code: string) =>
  `@@ -${line},2 +${line},3 @@\n async function at${line}(row: Row) {\n+  ${code}\n }\n`

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

const openBlockers = async () => (await contract())?.blockers.map(({ title }) => title).sort()

test('the same mistake in another function is a finding of its own, and each is settled for itself', async () => {
  pull.diff = inFile(FILE, hunk(10, 'saveUser(row)'))
  pull.raises = () => [USER]
  await deliverAndWait(pull)

  pull.head = 'bbbbbbb1'
  pull.diff += hunk(60, 'saveOrder(row)')
  pull.delta = inFile(FILE, hunk(60, 'saveOrder(row)'))
  pull.raises = () => [ORDER]
  await deliverAndWait(pull)
  expect(await openBlockers()).toEqual([ORDER.title, USER.title])
  expect(pull.threads).toHaveLength(2)

  pull.head = 'ccccccc1'
  pull.diff = pull.diff.replace('  saveOrder', '  await saveOrder')
  pull.delta = inFile(FILE, '@@ -61,1 +61,1 @@\n-  saveOrder(row)\n+  await saveOrder(row)\n')
  pull.raises = () => []
  pull.rules = ruleOn(ORDER.title, {
    ruling: 'fixed',
    reason: 'It is awaited.',
    file: FILE,
    line: 61,
    evidence: 'await saveOrder(row)',
  })
  await deliverAndWait(pull)
  expect(await openBlockers()).toEqual([USER.title])
  expect(pull.threads.map(({ isResolved }) => isResolved)).toEqual([false, true])
})

test('so is the same title in the file beside it, while the first still stands in its own', async () => {
  const [users, teams] = ['apps/shop/src/routes/users.ts', 'apps/shop/src/routes/teams.ts']
  const open = (file: string, what: string): LlmFinding => ({
    ...unawaited(what, 11),
    file,
    title: 'The route has no permission check',
    body: `Anybody can remove a ${what}.`,
    evidence: `remove: remove${what},`,
  })
  const route = (what: string) => `@@ -10,2 +10,3 @@\n export const route = {\n+  ${what},\n }\n`
  const placed = async () => (await contract())?.blockers.map(({ file }) => file).sort()

  pull.diff = inFile(users, route('remove: removeUser'))
  pull.raises = () => [open(users, 'User')]
  await deliverAndWait(pull)

  pull.head = 'bbbbbbb1'
  pull.delta = inFile(teams, route('remove: removeTeam'))
  pull.diff += pull.delta
  pull.raises = () => [open(teams, 'Team')]
  await deliverAndWait(pull)
  expect(await placed()).toEqual([teams, users])
  expect(pull.threads.map(({ path }) => path)).toEqual([users, teams])
  expect((await contract())?.blockers.map(({ since_round }) => since_round).sort()).toEqual([1, 2])

  pull.head = 'ccccccc1'
  const guarded = 'remove: guarded(removeTeam)'
  pull.diff = pull.diff.replace('remove: removeTeam', guarded)
  pull.delta = inFile(teams, `@@ -11,1 +11,1 @@\n-  remove: removeTeam,\n+  ${guarded},\n`)
  pull.raises = () => []
  pull.rules = ruleOn('Anybody can remove a Team', {
    ruling: 'fixed',
    reason: 'It is guarded.',
    file: teams,
    line: 11,
    evidence: guarded,
  })
  await deliverAndWait(pull)
  expect(await placed()).toEqual([users])
})

test('a dismissal speaks for the function it names, and not for the next one', async () => {
  pull.dismissed = [nameOf(USER)]
  pull.diff = inFile(FILE, hunk(60, 'saveOrder(row)'))
  pull.raises = () => [ORDER]
  await deliverAndWait(pull)
  expect(await openBlockers()).toEqual([ORDER.title])
})

test('two findings of one title are told apart by their lines when one is raised again', async () => {
  const near = { ...USER, title: 'Missing await' }
  const far = { ...ORDER, title: 'Missing await' }
  pull.diff = inFile(FILE, hunk(10, 'saveUser(row)') + hunk(60, 'saveOrder(row)'))
  pull.raises = () => [near, far]
  await deliverAndWait(pull)
  const placed = async () =>
    (await contract())?.blockers.map(({ id, line }) => `${id}:${line}`).sort()
  const before = await placed()
  expect(before).toHaveLength(2)

  pull.head = 'bbbbbbb1'
  pull.delta = inFile(
    FILE,
    '@@ -60,3 +60,3 @@\n async function at60(row: Row) {\n-  saveOrder(row)\n+  saveOrder(row, true)\n }\n',
  )
  pull.diff = pull.diff.replace('saveOrder(row)', 'saveOrder(row, true)')
  pull.raises = () => [{ ...far, evidence: 'saveOrder(row, true)' }]
  await deliverAndWait(pull)
  expect(await placed()).toEqual(before)
})
