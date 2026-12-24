import { randomBytes } from 'node:crypto'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { SQL } from 'bun'
import { getAppKind, getAvailableApps, parseAppArg } from '../utils/apps'
import { hasRailpack, reach, startContainer, stopContainer } from '../utils/container'
import { run } from '../utils/shell'
import type { Container } from '../utils/types'

/**
 * ✧･ﾟ: *✧･ﾟ:* SMOKE COMMAND *:･ﾟ✧*:･ﾟ✧
 *
 * Would this build run once it is deployed? (◕‿◕✿)
 */

const DEFAULT_SERVER = 'postgresql://postgres:postgres@localhost:5432/postgres'
/** Stands in for the other app when only one is started. */
const NOBODY = 'http://127.0.0.1:9'

const secret = () => randomBytes(32).toString('base64url')

function freeUrls(apps: string[]): Record<string, string> {
  const probes = apps.map(() =>
    Bun.listen({ hostname: '127.0.0.1', port: 0, socket: { data() {} } }),
  )
  const urls = probes.map(({ port }) => `http://127.0.0.1:${port}`)
  for (const probe of probes) probe.stop(true)
  return Object.fromEntries(apps.map((name, index) => [name, urls[index] ?? NOBODY]))
}

/** A page counts once it is rendered and the script that brings it to life is served too. */
async function checkPage(container: Container): Promise<void> {
  const page = await reach(container, '/')
  const script = (await page.text()).match(/["'](\/assets\/[^"']+\.js)["']/)?.[1]
  if (!script) throw new Error(`${container.appName} rendered ${page.url} without its script`)
  await reach(container, script)
}

async function check(container: Container): Promise<void> {
  const isSite = getAppKind(container.appName) === 'vite'
  await reach(container, isSite ? '/api/health' : '/health')
  if (isSite) await checkPage(container)
  console.log(`✅ ${container.appName} migrated, started and answers`)
}

/**
 * Starts the built apps the way a deploy does and checks that they answer: only what the image
 * ships, its start command with the migration in it, made-up settings, and an empty database on
 * the server `DATABASE_URL` names. `--then "<command>"` runs against them before they stop, with
 * their addresses in `<APP>_URL` and the token they share in `INTERNAL_TOKEN`.
 */
export async function smoke(args: string[]) {
  const only = parseAppArg(args)
  const apps = getAvailableApps().filter((name) => hasRailpack(name) && (!only || name === only))
  if (apps.length === 0) throw new Error('there is no app with a railpack.json to start')
  const then = args.includes('--then') ? args[args.indexOf('--then') + 1] : undefined

  const urls = freeUrls(apps)
  const addresses = Object.fromEntries(
    apps.map((name) => [`${name.toUpperCase().replaceAll('-', '_')}_URL`, urls[name] ?? NOBODY]),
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
  const postgres = new SQL(server.href, { max: 1 })
  await postgres.connect().catch((error: Error) => {
    throw new Error(`no Postgres to use on ${server.host}, set DATABASE_URL (${error.message})`)
  })
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-'))
  const databaseOf = (name: string) => `${path.basename(folder)}-${name}`.toLowerCase()
  const containers: Container[] = []

  let cleaning: Promise<void> | undefined
  const cleanUp = () => {
    cleaning ??= (async () => {
      await Promise.all(containers.map(stopContainer))
      for (const name of apps) {
        await postgres.unsafe(`drop database if exists "${databaseOf(name)}" with (force)`)
      }
      await postgres.close()
      fs.rmSync(folder, { recursive: true, force: true })
    })()
    return cleaning
  }
  process.once('SIGINT', () => void cleanUp().finally(() => process.exit(130)))

  try {
    for (const name of apps) {
      const url = urls[name] ?? NOBODY
      await postgres.unsafe(`create database "${databaseOf(name)}"`)
      const database = new URL(server.href)
      database.pathname = `/${databaseOf(name)}`
      const env = {
        ...settings,
        PORT: new URL(url).port,
        BASE_URL: url,
        DATABASE_URL: database.href,
      }
      containers.push(startContainer(name, path.join(folder, name), url, env))
    }
    await Promise.all(containers.map(check))
    if (then) {
      const env = { ...addresses, INTERNAL_TOKEN: settings.INTERNAL_TOKEN }
      await run(['sh', '-c', then], { env })
    }
  } catch (error) {
    for (const { appName, logFile } of containers) {
      console.log(`\n── what ${appName} said ──\n${fs.readFileSync(logFile, 'utf8')}`)
    }
    throw error
  } finally {
    await cleanUp()
  }
}
