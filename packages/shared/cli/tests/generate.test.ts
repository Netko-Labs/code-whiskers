import { afterAll, beforeAll, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import * as path from 'node:path'
import { startTestDatabase, untilTestDatabaseIsFree } from '@code-whiskers/test-db'
import { Glob } from 'bun'
import { query } from '../src/utils/postgres'
import { getRootDir } from '../src/utils/shell'
import { localDatabase } from './local-database'
import { ScratchRepo } from './scratch-repo'

const rootDir = getRootDir()
const repo = new ScratchRepo()
const app = repo.path('apps/my-app')
let printed: string

beforeAll(() => {
  for (const file of ['turbo/generators', 'package.json', 'biome.jsonc']) repo.copy(file)
  // The installed generator: `turbo gen` downloads one when it runs outside this repository. The
  // real one exits with 0 whatever became of it.
  const generator = `"${process.execPath}" "${rootDir}/node_modules/@turbo/gen/dist/cli.js"`
  repo.fake('turbo', `shift; ${generator} run "$@" --root "$PWD"; exit 0`)
  repo.fake('biome', `exec "${rootDir}/node_modules/.bin/biome" "$@"`)

  const { exitCode, stdout } = repo.run('generate:app', 'my-app')
  if (exitCode !== 0) throw new Error(`generate:app failed: ${stdout}`)
  printed = stdout
})
afterAll(() => repo.remove())

test('a new app deploys as studio does: its migrations first, then the server', () => {
  const railpack = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
  const reference = railpack(path.join(rootDir, 'apps/studio/railpack.json'))

  expect(railpack(path.join(app, 'railpack.json'))).toEqual(
    JSON.parse(JSON.stringify(reference).replaceAll('studio', 'my-app')),
  )
})

test('it has a migration journal before it has a table, or neither db:migrate nor a build works', () => {
  expect(repo.has('packages/my-app/repository/src/db/drizzle/meta/_journal.json')).toBe(true)
})

test('its first deploy leaves the list of migrations that `smoke` asks for, with none in it', async () => {
  await startTestDatabase()
  const script = repo.path('packages/my-app/repository/src/db/migrate.ts')
  // Nothing is installed next to the generated app here.
  const installed = path.join(rootDir, 'packages/shared/test-db/node_modules')
  const migrate = Bun.spawn([process.execPath, script], {
    env: { ...process.env, NODE_PATH: installed },
  })
  expect(await migrate.exited).toBe(0)
  await untilTestDatabaseIsFree()

  const list = 'select hash from drizzle.__drizzle_migrations'
  expect(await query(process.env.DATABASE_URL ?? '', list)).toEqual([])
})

test('it runs from its sample env, against the database its own compose file creates', () => {
  const { created, wanted, withoutHealthcheck } = localDatabase(app)

  expect(created).toEqual(wanted)
  expect(withoutHealthcheck).toEqual([])
})

test('the devtools are only ever imported on demand, so the server ships without them', () => {
  const files = [...new Glob('src/**/*.{ts,tsx}').scanSync({ cwd: app, absolute: true })]
  const transpiler = new Bun.Transpiler({ loader: 'tsx' })
  const imports = files.flatMap((file) => transpiler.scanImports(readFileSync(file, 'utf8')))
  const devtools = imports.filter((found) => found.path.includes('devtools'))

  expect(devtools.map(({ kind }) => kind)).toEqual(['dynamic-import'])
})

test('the next steps name it', () => {
  expect(printed).toContain('bun run repo dev --app my-app')
})

test('a name that is taken, or that no folder can have, is refused and changes nothing', () => {
  const files = () => [...new Glob('**/*').scanSync({ cwd: repo.path('.') })].sort()
  const before = files()
  const workspaces = readFileSync(repo.path('package.json'), 'utf8')

  for (const name of ['my-app', 'My App', '../my-app']) {
    expect({ name, exitCode: repo.run('generate:app', name).exitCode }).toEqual({
      name,
      exitCode: 1,
    })
  }

  expect(files()).toEqual(before)
  expect(readFileSync(repo.path('package.json'), 'utf8')).toBe(workspaces)
})

const lint = (...files: string[]) => {
  const biome = [repo.path('bin/biome'), 'check', ...files]
  const { exitCode, stderr } = Bun.spawnSync(biome, { cwd: repo.path('.') })
  return { exitCode, complaints: stderr.toString() }
}

test('it passes the lint CI runs', () => {
  expect(
    lint('package.json', 'apps/my-app', 'packages/my-app', 'packages/configs/my-app-config'),
  ).toEqual({ exitCode: 0, complaints: '' })
})

test('and so does a new library', () => {
  const { exitCode, stdout } = repo.run('generate:lib', 'my-lib')
  expect(exitCode).toBe(0)
  expect(stdout).toContain('packages/shared/my-lib is ready')

  expect(lint('packages/shared/my-lib')).toEqual({ exitCode: 0, complaints: '' })
})

test('a library that was not made is not called ready', () => {
  repo.write('packages/shared/taken/package.json', '{}')
  for (const name of ['taken', 'My Lib']) {
    const { exitCode, stdout } = repo.run('generate:lib', name)
    expect({ name, exitCode, isReady: stdout.includes('ready') }).toEqual({
      name,
      exitCode: 1,
      isReady: false,
    })
  }
})
