import { getAvailableApps, parseAppArg, validateApp } from '../utils/apps'
import { getRootDir, run } from '../utils/shell'

const MAX_WATCHERS = 100

/**
 * Run tests via turbo: every package's, or an app's and those of the packages it is built from
 */
export const test = async (args: string[]) => {
  const appName = parseAppArg(args)
  const watch = args.includes('--watch') || args.includes('-w')
  const coverage = args.includes('--coverage')
  const rootDir = getRootDir()

  const cmd: string[] = ['turbo', 'run', 'test']

  if (appName) {
    if (!validateApp(appName)) {
      console.error(`App "${appName}" not found`)
      console.log(`Available apps: ${getAvailableApps().join(', ')}`)
      process.exit(1)
    }
    cmd.push('--filter', `{./apps/${appName}}...`)
  }

  // A watcher never exits, so one waiting for a free slot would never start
  if (watch) cmd.push('--concurrency', String(MAX_WATCHERS))

  const extraFlags: string[] = []
  if (watch) extraFlags.push('--watch')
  if (coverage) extraFlags.push('--coverage')

  if (extraFlags.length > 0) {
    cmd.push('--', ...extraFlags)
  }

  await run(cmd, { cwd: rootDir })
}
