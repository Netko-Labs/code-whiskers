import { getAppDir, requireApp } from '../utils/apps'
import { run } from '../utils/shell'

/**
 * ✧･ﾟ: *✧･ﾟ:* DOCKER COMMANDS *:･ﾟ✧*:･ﾟ✧
 *
 * Docker Compose commands with profile support (◕‿◕✿)
 */

/** Services sit behind a profile named after their app: compose ignores them without it. */
export async function compose(appName: string, ...command: string[]) {
  await run(['docker', 'compose', '--profile', appName, ...command], { cwd: getAppDir(appName) })
}

/**
 * Start Docker containers for an app, and wait until their healthchecks pass
 */
export async function dockerUp(args: string[]) {
  const appName = requireApp(args)

  console.log(`🐳 Starting Docker containers for ${appName}...`)

  await compose(appName, 'up', '-d', '--wait')

  console.log(`✅ Docker containers for ${appName} are running!`)
}

/**
 * Stop Docker containers for an app
 */
export async function dockerDown(args: string[]) {
  const appName = requireApp(args)

  console.log(`🐳 Stopping Docker containers for ${appName}...`)

  await compose(appName, 'down')

  console.log(`✅ Docker containers for ${appName} stopped!`)
}
