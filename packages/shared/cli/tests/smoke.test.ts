import { afterEach, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { startTestDatabase } from '@code-whiskers/test-db'
import { assertStops, reach } from '../src/utils/container'
import { query } from '../src/utils/postgres'
import { ScratchRepo } from './scratch-repo'

const RAILPACK = {
  deploy: {
    inputs: [
      { step: 'packages:mise', include: ['/mise/installs/bun'] },
      { step: 'build', include: ['apps/demo/dist'] },
    ],
    startCommand: 'bun apps/demo/dist/migrate.js && bun apps/demo/dist/index.js',
    variables: { GREETING: 'hello' },
  },
}
const MIGRATE = `
  const { pathname } = new URL(process.env.DATABASE_URL)
  await Bun.write(Bun.stdout, 'migrated ' + pathname)
`
const SERVER = `
  Bun.serve({
    port: process.env.PORT,
    fetch: () => new Response(process.env.GREETING + ' from ' + process.env.NODE_ENV),
  })
`

const JOURNAL = 'apps/demo/dist/migrate/drizzle/meta/_journal.json'
const ONE_MIGRATION = '{"entries":[{"tag":"0000_notes"}]}'

// A third of the minute a test gets, so what ends it says what was missing.
const PATIENCE_MS = 20_000

async function until(what: string, isSo: () => boolean | Promise<boolean>): Promise<void> {
  const deadline = Date.now() + PATIENCE_MS
  while (!(await isSo())) {
    if (Date.now() > deadline) throw new Error(`waited ${PATIENCE_MS} ms for ${what}`)
    await Bun.sleep(1)
  }
}

let repo: ScratchRepo

beforeAll(() => startTestDatabase({ maxConnections: 5 }))
beforeEach(() => {
  repo = new ScratchRepo({ DATABASE_URL: process.env.DATABASE_URL ?? '' })
  repo.write('apps/demo/railpack.json', JSON.stringify(RAILPACK))
})
afterEach(async () => {
  repo.remove()
  // Every database the CLI creates is this one: PGlite has no second.
  await query(process.env.DATABASE_URL ?? '', 'drop schema if exists drizzle cascade')
})

describe('smoke', () => {
  test('starts an app as deployed and runs a command against it', async () => {
    repo.write('apps/demo/dist/migrate.js', MIGRATE)
    repo.write('apps/demo/dist/index.js', SERVER)

    const then = 'echo "$(curl -s $DEMO_URL/health), $(echo $INTERNAL_TOKEN | wc -c)" >> "$CALLS"'
    const { exitCode, output } = await repo.runBeside('smoke', '--then', then)

    expect(output).toContain('✅ demo migrated, started and answers')
    expect(output).toMatch(/✅ demo left \d+ ms after it was told to stop/)
    expect(exitCode).toBe(0)
    expect(repo.calls()[0]).toMatch(/^hello from production, +44$/)
  })

  test('gives the command what the app was started with', async () => {
    repo.write('apps/demo/dist/migrate.js', MIGRATE)
    repo.write(
      'apps/demo/dist/index.js',
      `const { DATABASE_URL, AUTH_SECRET, INTERNAL_TOKEN } = process.env
       const said = [DATABASE_URL, AUTH_SECRET, INTERNAL_TOKEN].join(' ')
       Bun.serve({ port: process.env.PORT, fetch: () => new Response(said) })`,
    )

    const own = 'echo "$(curl -s $DEMO_URL)" >> "$CALLS"'
    const given = 'echo "$DEMO_DATABASE_URL $AUTH_SECRET $INTERNAL_TOKEN" >> "$CALLS"'
    await repo.runBeside('smoke', '--then', `${own}; ${given}`)

    const [started, told] = repo.calls()
    expect(started).toMatch(/\/smoke-\w+-demo\S* \S{43} \S{43}$/)
    expect(told).toBe(started)
  })

  test('has one host outside, and lists for the command what the app sent there', async () => {
    repo.write('apps/demo/dist/migrate.js', MIGRATE)
    repo.write(
      'apps/demo/dist/index.js',
      `const send = async (url) => (await fetch(url, { method: 'POST', body: 'news' })).status
       Bun.serve({
         port: process.env.PORT,
         fetch: async (request) => {
           const to = new URL(request.url).searchParams.getAll('to')
           return Response.json(await Promise.all(to.map(send)))
         },
       })`,
    )

    const send = 'curl -s "$DEMO_URL?to=$OUTSIDE_URL/hook&to=https://192.0.2.1/hook"'
    const then = `echo "$(${send})" >> "$CALLS"; curl -s $OUTBOX_URL >> "$CALLS"`
    await repo.runBeside('smoke', '--then', then)

    const [answers = '', outbox = ''] = repo.calls()
    expect(JSON.parse(answers)).toEqual([200, 502])
    expect(JSON.parse(outbox)).toEqual([
      { method: 'POST', url: 'https://203.0.113.10/hook', body: 'news' },
    ])
  })

  test('fails on a file the checkout has and the image does not, and shows what the app said', async () => {
    repo.write('apps/demo/dist/migrate.js', MIGRATE)
    repo.write('apps/demo/dist/index.js', `import '../lib/greeting.js'\n${SERVER}`)
    repo.write('apps/demo/lib/greeting.js')

    const { exitCode, output } = await repo.runBeside('smoke')

    expect(exitCode).toBe(1)
    expect(output).toMatch(/migrated \/smoke-\w+-demo/)
    expect(output).toContain('greeting.js')
    expect(output).toContain('demo stopped on /health')
  })

  test('fails on a program the checkout has and the image does not', async () => {
    const { startCommand } = RAILPACK.deploy
    const deploy = { ...RAILPACK.deploy, startCommand: `migrate-tool && ${startCommand}` }
    repo.write('apps/demo/railpack.json', JSON.stringify({ deploy }))
    repo.write('apps/demo/dist/migrate.js', MIGRATE)
    repo.write('apps/demo/dist/index.js', SERVER)
    repo.fake('migrate-tool', 'exit 0')

    const { exitCode, output } = await repo.runBeside('smoke')

    expect(exitCode).toBe(1)
    expect(output).toContain('migrate-tool')
  })

  test('fails when the app answers and its migrations never ran', async () => {
    repo.write('apps/demo/dist/migrate.js', MIGRATE)
    repo.write('apps/demo/dist/index.js', SERVER)
    repo.write(JOURNAL, ONE_MIGRATION)

    const { exitCode, output } = await repo.runBeside('smoke')

    expect(exitCode).toBe(1)
    expect(output).toContain('demo answers with 0 of its 1 migrations applied')
    expect(output).toContain('relation "drizzle.__drizzle_migrations" does not exist')
  })

  test('says what the database said when that is not about migrations', async () => {
    repo.write(
      'apps/demo/dist/migrate.js',
      `const database = new Bun.SQL(process.env.DATABASE_URL)
       await database.unsafe('create schema drizzle')
       await database.unsafe('create view drizzle.__drizzle_migrations as select 1 / 0 as hash')
       await database.close()`,
    )
    repo.write('apps/demo/dist/index.js', SERVER)
    repo.write(JOURNAL, ONE_MIGRATION)

    const { exitCode, output } = await repo.runBeside('smoke')

    expect(exitCode).toBe(1)
    expect(output).toContain('did not say what is applied there: division by zero')
    expect(output).not.toContain('migrate.js first')
  })

  test.each([
    ['public, max-age=31536000, immutable', 1],
    ['no-store', 0],
  ])('a site that says "%s" of a script it lacks ends with %i', async (caching, expected) => {
    repo.write('apps/demo/vite.config.ts')
    const { deploy } = JSON.parse(JSON.stringify(RAILPACK).replaceAll('/dist', '/.output'))
    repo.write('apps/demo/railpack.json', JSON.stringify({ deploy }))
    repo.write('apps/demo/.output/migrate.js', MIGRATE)
    repo.write(
      'apps/demo/.output/index.js',
      `const page = '<script src="/assets/main-1a2b.js"></script>'
       const missing = { status: 404, headers: { 'cache-control': '${caching}' } }
       Bun.serve({
         port: process.env.PORT,
         fetch: ({ url }) => url.endsWith('elsewhere.js') ? new Response('', missing) : new Response(page),
       })`,
    )

    const { exitCode, output } = await repo.runBeside('smoke')

    expect(exitCode).toBe(expected)
    if (expected) expect(output).toContain(`answers 404 with "${caching}" for a script`)
  })

  test('fails when the command it ran does', async () => {
    repo.write('apps/demo/dist/migrate.js', MIGRATE)
    repo.write('apps/demo/dist/index.js', SERVER)

    expect((await repo.runBeside('smoke', '--then', 'exit 3')).exitCode).toBe(1)
  })

  test('gives up on an app that takes the request and never answers it', async () => {
    const unanswered = Promise.withResolvers<Response>()
    const silent = Bun.serve({ port: 0, fetch: () => unanswered.promise })
    const container = {
      appName: 'demo',
      folder: '',
      url: silent.url.origin,
      databaseUrl: '',
      logFile: '',
      process: Bun.spawn(['sleep', '60']),
    }

    const answer = reach(container, '/health', 300)
    await expect(answer).rejects.toThrow('demo does not answer on /health')

    container.process.kill()
    // Bun counts the request until its handler is done, and stopping waits for that.
    unanswered.resolve(new Response())
    await silent.stop(true)
  })

  test('gives up on an app that stays when it is told to stop', async () => {
    const deaf = Bun.spawn(['sh', '-c', 'trap "" TERM; echo deaf; while :; do sleep 0.1; done'], {
      detached: true,
      stdout: 'pipe',
    })
    await deaf.stdout.getReader().read()
    const container = {
      appName: 'demo',
      folder: '',
      url: '',
      databaseUrl: '',
      logFile: '',
      process: deaf,
    }

    await expect(assertStops(container, 300)).rejects.toThrow('demo is still there 300 ms after')
    process.kill(-deaf.pid, 'SIGKILL')
    await deaf.exited
  })

  test.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ] as const)('leaves no server and no database behind after a %s', async (signal, expected) => {
    repo.write('apps/demo/dist/migrate.js', MIGRATE)
    repo.write(
      'apps/demo/dist/index.js',
      `Bun.serve({ port: process.env.PORT, fetch: () => new Response(null, { status: 503 }) })
       await Bun.write('${repo.path('address')}', process.env.BASE_URL)`,
    )

    await using cli = repo.start('smoke')
    let address = ''
    await until('the app to start', async () => {
      address = repo.has('address') ? await Bun.file(repo.path('address')).text() : ''
      return address !== ''
    })
    // `bun run` passes on what the terminal has sent already, so it never comes just once.
    await until(`the CLI to end after a ${signal}`, () => {
      const hasEnded = cli.exitCode !== null || cli.signalCode !== null
      if (!hasEnded) cli.kill(signal)
      return hasEnded
    })

    expect(await cli.exited).toBe(expected)
    await expect(fetch(address)).rejects.toThrow()
    const left = "select datname from pg_database where datname like 'smoke-%'"
    expect(await query(process.env.DATABASE_URL ?? '', left)).toEqual([])
  })

  test('says what to build when there is nothing to start', async () => {
    const { exitCode, output } = await repo.runBeside('smoke')

    expect(exitCode).toBe(1)
    expect(output).toContain('run bun run repo build --app demo first')
  })
})
