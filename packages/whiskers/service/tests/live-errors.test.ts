import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { SentryEventSchema } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { deleteIssue, ingestEvent } from '../src/mutations'
import { getRepositoryIssues } from '../src/queries'
import * as outcome from '../src/review/outcome'
import { productionSignals } from '../src/review/production'
import { addProject } from './support/alerts'
import { CART, CART_DIFF } from './support/cart'
import { openPullRequest } from './support/pull-request'
import { reviewPush } from './support/review-push'

type Sent = Record<string, unknown>

const errorAt = (frame: Sent) => {
  return { type: 'Error', value: 'boom', stacktrace: { frames: [{ in_app: true, ...frame }] } }
}
const send = (exception: unknown) => ingestEvent('1', SentryEventSchema.parse({ exception }))
const raise = (frame: Sent) => send({ values: [errorAt(frame)] })

const heardOf = async (...changedFiles: string[]) =>
  productionSignals(await getRepositoryIssues('acme/shop'), changedFiles)

/** Every table of the database that says it, in whichever column. */
async function tablesSaying(word: string): Promise<string[]> {
  const tables = await db.execute<{ name: string }>(
    sql`select tablename as name from pg_tables where schemaname = 'public' order by name`,
  )
  const rows = await Promise.all(
    tables.map(({ name }) =>
      db.execute(
        sql`select from ${sql.identifier(name)} t where t::text ilike ${`%${word}%`} limit 1`,
      ),
    ),
  )
  return tables.flatMap(({ name }, at) => (rows[at]?.length ? [name] : []))
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addProject()
})
afterEach(() => mock.restore())

/** Each SDK names a frame its own way, and few of those names read like a path. */
describe('a review hears of a live error in a file that changes', () => {
  test.each<[string, string, Sent]>([
    [
      'Node',
      'src/auth/otp.ts',
      { module: 'auth:otp.ts', filename: '/srv/app/src/auth/otp.ts', function: 'verifyOtp' },
    ],
    [
      'Node, a short name beside the entry',
      'apps/web/src/cart.ts',
      { module: 'cart.ts', filename: '/srv/app/src/cart.ts', function: 'total' },
    ],
    [
      'Node, compiled',
      'src/orders/orders.service.ts',
      { module: 'orders:orders.service', filename: '/app/dist/orders/orders.service.js' },
    ],
    [
      'PHP',
      'src/Cart.php',
      { filename: '/src/Cart.php', abs_path: '/srv/src/Cart.php', function: 'Shop\\Cart::pay' },
    ],
    [
      'Ruby',
      'lib/shop/cart.rb',
      { module: 'Shop::Cart', filename: 'lib/shop/cart.rb', function: 'total' },
    ],
    [
      'Go',
      'internal/cart/prices.go',
      { module: 'shop/internal/cart', abs_path: '/src/internal/cart/prices.go', function: 'Load' },
    ],
    [
      '.NET',
      'src/Shop/Cart.cs',
      { filename: 'Cart.cs', abs_path: '/build/src/Shop/Cart.cs', function: 'void Cart.Load()' },
    ],
    [
      'Python',
      'shop/cart.py',
      { module: 'shop.cart', filename: 'shop/cart.py', abs_path: '/app/shop/cart.py' },
    ],
    [
      'Java, whose SDK sends no path',
      'src/main/java/shop/Cart.java',
      { module: 'shop.Cart', filename: 'Cart.java', function: 'total' },
    ],
  ])('%s: %s', async (_, file, frame) => {
    await raise(frame)
    expect(await heardOf('README.md', file)).toMatchObject([
      { file, function: frame.function ?? null },
    ])
  })

  test('which is where it was thrown, not where its cause was', async () => {
    const [cause, thrown] = ['/app/src/db/pool.ts', '/app/src/pay/charge.ts']
    await send({ values: [errorAt({ filename: cause }), errorAt({ filename: thrown })] })
    expect(await heardOf('src/db/pool.ts')).toEqual([])
    expect(await heardOf('src/pay/charge.ts')).toHaveLength(1)
  })

  test('where the newest event says, once the file has moved', async () => {
    const inFile = (filename: string) => raise({ module: 'otp', filename, function: 'verify' })
    await inFile('/app/src/auth/otp.ts')
    await inFile('/app/src/login/otp.ts')
    expect(await heardOf('src/auth/otp.ts')).toEqual([])
    expect(await heardOf('src/login/otp.ts')).toMatchObject([{ eventCount: 2 }])
  })

  test('also from an SDK that sends its errors as a bare list', async () => {
    await send([errorAt({ module: 'auth:otp.ts', filename: '/srv/app/src/auth/otp.ts' })])
    expect(await heardOf('src/auth/otp.ts')).toHaveLength(1)
  })

  test.each([
    [
      'the index of another package',
      'packages/cart/src/index.ts',
      '/app/packages/pay/src/index.ts',
    ],
    ['a short name without a folder', 'src/shop/cart.rs', 'cart.rs'],
  ])('and not of one in %s', async (_, file, filename) => {
    await raise({ filename, function: 'run' })
    expect(await heardOf(file)).toEqual([])
  })

  test.each(['packages/pay/src/index.ts', 'src/index.ts'])('and of one in %s', async (file) => {
    await raise({ module: 'index.ts', filename: `/app/${file}`, function: 'run' })
    expect(await heardOf(file)).toHaveLength(1)
  })
})

test('the reviewer is told of the most frequent, and the review counts what was left out', async () => {
  const pull = openPullRequest()
  pull.diff = CART_DIFF
  const failIn = (name: string) => raise({ filename: `/app/${CART}`, function: name })
  for (const name of [...'abcdefghijk', 'k']) await failIn(name)
  const asked = spyOn(outcome, 'reviewChunks')
  const { review } = await reviewPush(pull)
  const context = asked.mock.calls[0]?.[2] ?? ''
  const [first, ...others] = context.match(/^- src\/cart\.ts \(`.`\)/gm) ?? []
  expect(first).toContain('`k`')
  expect(others).toHaveLength(7)
  expect(review.remarks).toEqual([
    'Left out of what the reviewer was told: 3 live errors in the changed files.',
  ])
  expect(pull.reviews.at(-1)?.body).toContain('3 live errors in the changed files')
})

test('once the issue is deleted, nothing the reviewer was told of it is left', async () => {
  const pull = openPullRequest()
  pull.diff = CART_DIFF
  const told = { ...errorAt({ filename: `/app/${CART}`, function: 'hunter2' }), value: 'hunter2' }
  const stored = await send({ values: [told] })
  const asked = spyOn(outcome, 'reviewChunks')
  await reviewPush(pull)
  expect(asked.mock.calls[0]?.[2]).toContain('`Error: hunter2`')
  expect(await tablesSaying('hunter2')).toEqual(['event', 'issue'])

  await deleteIssue({ projectId: '1', issueId: stored?.issueId ?? '' })
  expect(await tablesSaying('hunter2')).toEqual([])
})
