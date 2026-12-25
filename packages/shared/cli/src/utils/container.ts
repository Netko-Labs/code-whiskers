import * as fs from 'node:fs'
import * as path from 'node:path'
import { getAppDir, getOutDir } from './apps'
import { isNotMigrated, query } from './postgres'
import { getRootDir } from './shell'
import type { Container, MigrationJournal, Railpack } from './types'

/** What a starved machine may need. Only an app that hangs takes it all: a stop is seen at once. */
const START_TIMEOUT_MS = 90_000
const RETRY_MS = 500

export function hasRailpack(appName: string): boolean {
  return fs.existsSync(path.join(getAppDir(appName), 'railpack.json'))
}

/**
 * The app as its image holds it: only the build output `railpack.json` ships, in a folder of its
 * own, started with its start command. A file the image would miss is missing here too.
 */
export function startContainer(
  appName: string,
  folder: string,
  url: string,
  databaseUrl: string,
  env: Record<string, string>,
): Container {
  const { deploy } = JSON.parse(
    fs.readFileSync(path.join(getAppDir(appName), 'railpack.json'), 'utf8'),
  ) as Railpack
  const shipped = deploy.inputs.filter(({ step }) => step === 'build').flatMap((i) => i.include)
  for (const file of shipped) {
    const built = path.join(getRootDir(), file)
    if (!fs.existsSync(built)) {
      throw new Error(`${file} does not exist: run bun run repo build --app ${appName} first`)
    }
    fs.cpSync(built, path.join(folder, file), { recursive: true, verbatimSymlinks: true })
  }

  const logFile = path.join(folder, 'output.log')
  const log = fs.openSync(logFile, 'a')
  const child = Bun.spawn(['sh', '-c', deploy.startCommand], {
    cwd: folder,
    env: {
      // Not the caller's PATH: `bun run` puts the checkout's node_modules/.bin on it.
      PATH: `${path.dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`,
      HOME: folder,
      ...deploy.variables,
      ...env,
      PORT: new URL(url).port,
      BASE_URL: url,
      DATABASE_URL: databaseUrl,
    },
    stdio: ['ignore', log, log],
    // Its own process group: the command is a shell with the server below it.
    detached: true,
  })
  return { appName, folder, url, databaseUrl, logFile, process: child }
}

/** Waits until the container answers `route` with a 2xx. The limit covers reading the body too. */
export async function reach(
  container: Container,
  route: string,
  timeoutMs = START_TIMEOUT_MS,
): Promise<Response> {
  const limit = AbortSignal.timeout(timeoutMs)
  let outcome = 'does not answer'
  while (!limit.aborted) {
    const response = await fetch(container.url + route, { signal: limit }).catch(() => undefined)
    if (response?.ok) return response
    if (response) outcome = `answers ${response.status}`
    if (container.process.exitCode !== null) {
      outcome = 'stopped'
      break
    }
    await Bun.sleep(RETRY_MS)
  }
  throw new Error(`${container.appName} ${outcome} on ${route}`)
}

/** A start command without the migration answers just as well, so this asks the database. */
export async function assertMigrated({ appName, folder, databaseUrl }: Container): Promise<void> {
  const drizzle = path.join(folder, 'apps', appName, getOutDir(appName), 'migrate', 'drizzle')
  if (!fs.existsSync(drizzle)) return
  const { entries } = JSON.parse(
    fs.readFileSync(path.join(drizzle, 'meta', '_journal.json'), 'utf8'),
  ) as MigrationJournal

  let applied = 0
  let refusal = ''
  try {
    // Migrating creates this table even when there is nothing to apply yet
    const statement = 'select hash from drizzle.__drizzle_migrations'
    applied = (await query(databaseUrl, statement)).length
    if (applied === entries.length) return
  } catch (error) {
    const said = error instanceof Error ? error.message : String(error)
    if (!isNotMigrated(error)) {
      throw new Error(`the database of ${appName} did not say what is applied there: ${said}`)
    }
    refusal = ` (${said})`
  }
  throw new Error(
    `${appName} answers with ${applied} of its ${entries.length} migrations applied${refusal}: ` +
      'the startCommand in its railpack.json has to run migrate.js first',
  )
}

/** The shell and the server below it. Everything they wrote goes too, so nothing has to finish. */
export async function stopContainer({ process: child }: Container): Promise<void> {
  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch {
    // It stopped by itself
  }
  await child.exited
}
