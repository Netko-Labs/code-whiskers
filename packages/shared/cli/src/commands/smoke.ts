import { randomBytes } from 'node:crypto'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { getAppKind, getAvailableApps, parseAppArg } from '../utils/apps'
import {
  assertMigrated,
  assertMissingNotKept,
  assertStops,
  hasRailpack,
  reach,
  startContainer,
  stopContainer,
} from '../utils/container'
import { openOutside } from '../utils/outside'
import { freePorts } from '../utils/ports'
import { query } from '../utils/postgres'
import { run, stopRequest } from '../utils/shell'
import type { Container, Outside } from '../utils/types'

/**
 * ✧･ﾟ: *✧･ﾟ:* SMOKE COMMAND *:･ﾟ✧*:･ﾟ✧
 *
 * Would this build run once it is deployed? (◕‿◕✿)
 */

const DEFAULT_SERVER = 'postgresql://postgres:postgres@localhost:5432/postgres'
/** Stands in for the other app when only one is started. */
const NOBODY = 'http://127.0.0.1:9'

const secret = () => randomBytes(32).toString('base64url')
const envPrefix = (appName: string) => appName.toUpperCase().replaceAll('-', '_')

/** A page counts once it is rendered and the script that brings it to life is served too. */
async function checkPage(container: Container): Promise<void> {
  const page = await reach(container, '/')
  const script = (await page.text()).match(/["'](\/assets\/[^"']+\.js)["']/)?.[1]
  if (!script) throw new Error(`${container.appName} rendered ${page.url} without its script`)
  await reach(container, script)
  await assertMissingNotKept(container, script)
}

async function check(container: Container): Promise<void> {
  const isSite = getAppKind(container.appName) === 'vite'
  await reach(container, isSite ? '/api/health' : '/health')
  if (isSite) await checkPage(container)
  await assertMigrated(container)
  console.log(`✅ ${container.appName} migrated, started and answers`)
}

/**
 * Starts the built apps the way a deploy does and checks that they answer, and leave when they are
 * told to: only what the image ships, its start command with the migration in it, made-up settings,
 * and an empty database on the server `DATABASE_URL` names. `--then "<command>"` runs against them
 * before they stop, with their addresses in `<APP>_URL`, their databases in `<APP>_DATABASE_URL` and
 * the secrets they have in `AUTH_SECRET` and `INTERNAL_TOKEN`. All they reach over HTTPS is
 * `OUTSIDE_URL`, and `OUTBOX_URL` lists what they sent there.
 */
export async function smoke(args: string[]) {
  const only = parseAppArg(args)
  const apps = getAvailableApps().filter((name) => hasRailpack(name) && (!only || name === only))
  if (apps.length === 0) throw new Error('there is no app with a railpack.json to start')
  const then = args.includes('--then') ? args[args.indexOf('--then') + 1] : undefined

  const ports = freePorts(apps.length)
  const urls = Object.fromEntries(
    apps.map((name, index) => [name, `http://127.0.0.1:${ports[index]}`]),
  )
  const addresses = Object.fromEntries(
    apps.map((name) => [`${envPrefix(name)}_URL`, urls[name] ?? NOBODY]),
  )
  const settings = {
    NODE_ENV: 'production',
    AUTH_SECRET: secret(),
    ENCRYPTION_KEY: secret(),
    INTERNAL_TOKEN: secret(),
    WEB_BASE_URL: urls.studio ?? NOBODY,
    WHISKERS_URL: NOBODY,
    ...addresses,
  }

  const server = new URL(process.env.DATABASE_URL ?? DEFAULT_SERVER)
  await query(server.href, 'select 1').catch((error: Error) => {
    throw new Error(`no Postgres to use on ${server.host}, set DATABASE_URL (${error.message})`)
  })
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-'))
  const databaseOf = (name: string) => `${path.basename(folder)}-${name}`.toLowerCase()
  const containers: Container[] = []

  const runThen = async (command: string, outside: Outside) => {
    const databases = containers.map(({ appName, databaseUrl }) => [
      `${envPrefix(appName)}_DATABASE_URL`,
      databaseUrl,
    ])
    const env = {
      ...addresses,
      ...Object.fromEntries(databases),
      AUTH_SECRET: settings.AUTH_SECRET,
      INTERNAL_TOKEN: settings.INTERNAL_TOKEN,
      OUTSIDE_URL: outside.url,
      OUTBOX_URL: outside.outboxUrl,
    }
    await run(['sh', '-c', command], { env })
  }
  const checkAll = async (outside: Outside) => {
    await Promise.all(containers.map(check))
    if (then) await runThen(then, outside)
    await Promise.all(containers.map((container) => assertStops(container)))
    return 0
  }

  const stopped = stopRequest()
  let outside: Outside | undefined
  let exitCode: number
  try {
    outside = await openOutside(folder)
    const env = { ...settings, ...outside.env }
    for (const name of apps) {
      const url = urls[name] ?? NOBODY
      await query(server.href, `create database "${databaseOf(name)}"`)
      const database = new URL(server.href)
      database.pathname = `/${databaseOf(name)}`
      containers.push(startContainer(name, path.join(folder, name), url, database.href, env))
    }
    exitCode = await Promise.race([stopped, checkAll(outside)])
  } catch (error) {
    for (const { appName, logFile } of containers) {
      console.log(`\n── what ${appName} said ──\n${fs.readFileSync(logFile, 'utf8')}`)
    }
    throw error
  } finally {
    await Promise.all(containers.map(stopContainer))
    await outside?.close()
    fs.rmSync(folder, { recursive: true, force: true })
    for (const name of apps) {
      await query(server.href, `drop database if exists "${databaseOf(name)}" with (force)`)
    }
  }
  if (exitCode) process.exit(exitCode)
}
