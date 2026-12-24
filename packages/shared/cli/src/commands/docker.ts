import { getAppDir, getAvailableApps, parseAppArg, validateApp } from '../utils/apps'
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
  const appName = parseAppArg(args)

  if (!appName) {
    console.error('❌ Please specify an app with --app <name>')
    console.log(`Available apps: ${getAvailableApps().join(', ')}`)
    process.exit(1)
  }

  if (!validateApp(appName)) {
    console.error(`❌ App "${appName}" not found`)
    console.log(`Available apps: ${getAvailableApps().join(', ')}`)
    process.exit(1)
  }

  console.log(`🐳 Starting Docker containers for ${appName}...`)

  await compose(appName, 'up', '-d', '--wait')

  console.log(`✅ Docker containers for ${appName} are running!`)
}

/**
 * Stop Docker containers for an app
 */
export async function dockerDown(args: string[]) {
  const appName = parseAppArg(args)

  if (!appName) {
    console.error('❌ Please specify an app with --app <name>')
    console.log(`Available apps: ${getAvailableApps().join(', ')}`)
    process.exit(1)
  }

  if (!validateApp(appName)) {
    console.error(`❌ App "${appName}" not found`)
    console.log(`Available apps: ${getAvailableApps().join(', ')}`)
    process.exit(1)
  }

  console.log(`🐳 Stopping Docker containers for ${appName}...`)

  await compose(appName, 'down')

  console.log(`✅ Docker containers for ${appName} stopped!`)
}
