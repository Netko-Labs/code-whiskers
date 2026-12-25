import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { getAppPort } from '../src/utils/apps'
import { getRootDir } from '../src/utils/shell'
import { ScratchRepo } from './scratch-repo'

const LISTEN = 'console.log(Bun.serve({ port: 0, fetch: () => new Response() }).port)'

let repo: ScratchRepo
beforeEach(() => {
  repo = new ScratchRepo()
})
afterEach(() => repo.remove())

describe('clean', () => {
  test('removes what builds leave behind, at any depth, and keeps what was installed', () => {
    const built = [
      'node_modules/.cache/babel/entry',
      'apps/demo/.output/server/index.mjs',
      'apps/demo/.turbo/turbo-build.log',
      'packages/demo/repository/dist/index.js',
      'packages/demo/repository/tsconfig.tsbuildinfo',
    ]
    const kept = [
      'node_modules/lib/dist/index.js',
      'apps/demo/node_modules/lib/dist/index.js',
      'apps/demo/.env',
      'packages/shared/cli/src/index.ts',
    ]
    for (const file of [...built, ...kept]) if (!repo.has(file)) repo.write(file)

    expect(repo.run('clean').exitCode).toBe(0)

    expect(built.filter((file) => repo.has(file))).toEqual([])
    expect(kept.filter((file) => !repo.has(file))).toEqual([])
  })
})

describe('rename', () => {
  test('covers the sources and workflows, not what was installed, built or checked out', () => {
    const sources = ['apps/demo/src/index.ts', '.github/workflows/ci.yml']
    const others = [
      'apps/demo/node_modules/lib/index.js',
      'packages/demo/service/dist/index.js',
      'apps/demo/.output/server/index.js',
      '.claude/worktrees/other/package.json',
    ]
    for (const file of [...sources, ...others]) repo.write(file, '"@code-whiskers/ui"')

    const { exitCode, stdout } = repo.run('rename:preview', '@acme')

    expect(exitCode).toBe(0)
    expect(sources.filter((file) => !stdout.includes(file))).toEqual([])
    expect(others.filter((file) => stdout.includes(file))).toEqual([])
  })
})

describe('docker', () => {
  test('reset deletes the data, waits for the new database, then migrates it', () => {
    const { exitCode, stdout } = repo.run('reset', '--app', 'demo')

    expect(exitCode).toBe(0)
    expect(stdout).toContain('demo has been reset')
    expect(repo.calls()).toEqual([
      'docker compose --profile demo down --volumes in demo',
      'docker compose --profile demo up -d --wait in demo',
      'migrate postgres://demo',
    ])
  })

  test('stopping keeps the data', () => {
    expect(repo.run('docker:down', '--app', 'demo').exitCode).toBe(0)
    expect(repo.calls()).toEqual(['docker compose --profile demo down in demo'])
  })

  test('logs reads the services behind the profile of the app', () => {
    expect(repo.run('logs', '--app', 'demo', '-f').exitCode).toBe(0)
    expect(repo.calls()).toEqual(['docker compose --profile demo logs --tail=100 -f in demo'])
  })
})

describe('db:generate', () => {
  const generating = (script: string) => {
    const scripts = { 'db:generate': script }
    repo.write('packages/demo/repository/package.json', JSON.stringify({ scripts }))
    return repo.runBeside('db:generate', '--app', 'demo')
  }

  test('says so when there is nothing left to do', async () => {
    const { exitCode, output } = await generating('echo "No schema changes, nothing to migrate"')

    expect(exitCode).toBe(0)
    expect(output).toContain('Schema generation for demo completed')
  })

  // As it does when a column may be renamed and nobody is there to ask, or a schema does not load
  test('fails when drizzle-kit prints an error, which it never exits with', async () => {
    const { exitCode, output } = await generating('echo "Prompts require a terminal" >&2')

    expect(exitCode).toBe(1)
    expect(output).toContain('Prompts require a terminal')
    expect(output).not.toContain('completed')
  })
})

describe('build', () => {
  const drizzle = 'packages/demo/repository/src/db/drizzle'
  const building = (entries: { tag: string; when: number }[]) => {
    repo.write('apps/demo/src/index.ts', 'export {}')
    repo.write('packages/demo/repository/src/db/migrate.ts', 'export {}')
    repo.write(`${drizzle}/0000_notes.sql`)
    repo.write(`${drizzle}/0001_tags.sql`)
    repo.write(`${drizzle}/meta/_journal.json`, JSON.stringify({ entries }))
    return repo.runBeside('build', '--app', 'demo')
  }

  test('ships the migrations next to the server', async () => {
    const { exitCode } = await building([
      { tag: '0000_notes', when: 1 },
      { tag: '0001_tags', when: 2 },
    ])

    expect(exitCode).toBe(0)
    expect(repo.has('apps/demo/dist/migrate/migrate.js')).toBe(true)
    expect(repo.has('apps/demo/dist/migrate/drizzle/0001_tags.sql')).toBe(true)
  })

  test('fails on a migration whose file is missing', async () => {
    const { exitCode, output } = await building([{ tag: '0002_lost', when: 1 }])

    expect(exitCode).toBe(1)
    expect(output).toContain('files that do not exist: 0002_lost.sql')
  })

  // Drizzle applies what is stamped later than the last one a database has, and says nothing of the rest
  test('fails on a migration that a database with the one before it would skip', async () => {
    const { exitCode, output } = await building([
      { tag: '0000_notes', when: 2 },
      { tag: '0001_tags', when: 1 },
    ])

    expect(exitCode).toBe(1)
    expect(output).toContain('a deploy would skip: 0001_tags')
  })
})

describe('status', () => {
  test('names the containers and where the apps listen', () => {
    repo.fake('docker', 'echo demo-db')

    const { exitCode, stdout } = repo.run('status')

    expect(exitCode).toBe(0)
    expect(stdout).toContain('Docker: ✓ Running\nContainers: demo-db')
    expect(stdout).toContain('demo: Port ')
  })

  test('says so and goes on when Docker does not answer', async () => {
    repo.fake('docker', 'exec sleep 60')

    const { exitCode, output } = await repo.runBeside('status')

    expect(exitCode).toBe(0)
    expect(output).toContain('Docker: ✗ Does not answer')
    expect(output).toContain('demo: Port ')
  }, 15_000)
})

describe('without portless', () => {
  const inherited = process.env.PORT
  beforeEach(() => {
    delete process.env.PORT
  })
  afterEach(() => {
    if (inherited !== undefined) process.env.PORT = inherited
  })

  // dev frees the port first: the wrong default stops the other app
  test('each app has a port of its own', () => {
    expect(getAppPort('studio', {})).toBe(3000)
    expect(getAppPort('whiskers', {})).toBe(3002)
    expect(getAppPort('whiskers', { PORT: '4000' })).toBe(4000)
  })
})

describe.skipIf(!Bun.which('lsof'))('serve on a port that is taken', () => {
  let running: Bun.Subprocess<'ignore', 'pipe', 'inherit'>

  /** The port of a server somebody started in this folder; the demo app is set to use the same. */
  async function takenFrom(folder: string): Promise<string> {
    running = Bun.spawn([process.execPath, '-e', LISTEN], { cwd: folder, stdout: 'pipe' })
    const { value } = await running.stdout.getReader().read()
    const port = new TextDecoder().decode(value).trim()
    repo.write('apps/demo/.env', `PORTLESS=0\nPORT=${port}`)
    repo.fake('bun', 'echo "bun $*" >> "$CALLS"')
    return port
  }
  afterEach(() => running.kill())

  test('replaces a server that was left behind in this repository', async () => {
    await takenFrom(repo.path('apps/demo'))

    expect(repo.run('serve', '--app', 'demo').exitCode).toBe(0)

    await running.exited
    expect(running.signalCode).toBe('SIGKILL')
    expect(repo.calls()).toEqual(['bun run --watch src/index.ts'])
  })

  test('leaves the program of another project running and says what to do', async () => {
    const port = await takenFrom(tmpdir())

    const { exitCode, output } = await repo.runBeside('serve', '--app', 'demo')

    expect(exitCode).toBe(1)
    expect(output).toContain(`Port ${port} is in use by another program (PID: ${running.pid})`)
    expect((await fetch(`http://localhost:${port}`)).ok).toBe(true)
    expect(repo.calls()).toEqual([])
  })
})

describe('test', () => {
  test('--app runs the tests of the app and of the packages it is built from', () => {
    // The real turbo, asked only to list what it would run
    const turbo = `${getRootDir()}/node_modules/.bin/turbo`
    repo.fake('turbo', `cd "${getRootDir()}" && exec "${turbo}" "$@" --dry=json`)
    for (const app of ['studio', 'whiskers']) repo.write(`apps/${app}/package.json`, '{}')
    const plan = (app: string) => {
      const { packages } = JSON.parse(repo.run('test', '--app', app).stdout) as {
        packages: string[]
      }
      return packages
    }

    expect(plan('whiskers')).toContain('@code-whiskers/whiskers-service')
    expect(plan('whiskers')).not.toContain('@code-whiskers/studio-service')
    expect(plan('studio')).toContain('@code-whiskers/studio-service')
  })
})
