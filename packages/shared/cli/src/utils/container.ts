import * as fs from 'node:fs'
import * as path from 'node:path'
import { getAppDir } from './apps'
import { getRootDir } from './shell'
import type { Container, Railpack } from './types'

const START_TIMEOUT_MS = 30_000
const RETRY_MS = 500
const STOP_TIMEOUT_MS = 10_000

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
  const process = Bun.spawn(['sh', '-c', deploy.startCommand], {
    cwd: folder,
    env: { PATH: Bun.env.PATH, HOME: folder, ...deploy.variables, ...env },
    stdio: ['ignore', log, log],
    // Its own process group: the command is a shell with the server below it.
    detached: true,
  })
  return { appName, url, logFile, process }
}

/** Waits until the container answers `route` with a 2xx. */
export async function reach(container: Container, route: string): Promise<Response> {
  const deadline = Date.now() + START_TIMEOUT_MS
  let outcome = 'does not answer'
  while (Date.now() < deadline) {
    const response = await fetch(container.url + route).catch(() => undefined)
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

/** Asks the whole group to stop, and insists on whatever is left of it. */
export async function stopContainer({ process: child }: Container): Promise<void> {
  const signal = (name: NodeJS.Signals) => {
    try {
      process.kill(-child.pid, name)
    } catch {
      // Nobody left to hear it
    }
  }
  signal('SIGTERM')
  const insist = setTimeout(signal, STOP_TIMEOUT_MS, 'SIGKILL')
  await child.exited
  clearTimeout(insist)
  signal('SIGKILL')
}
