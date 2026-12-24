import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { getAppPort } from '../src/utils/apps'
import { getRootDir } from '../src/utils/shell'
import { ScratchRepo } from './scratch-repo'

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
