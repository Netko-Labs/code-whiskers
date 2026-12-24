import { getAvailableApps, parseAppArg, validateApp } from '../utils/apps'
import { dbMigrate } from './db'
import { compose, dockerUp } from './docker'

/**
 * ✧･ﾟ: *✧･ﾟ:* RESET COMMANDS *:･ﾟ✧*:･ﾟ✧
 *
 * Reset an app's Docker containers and database (◕‿◕✿)
 */

/**
 * Remove an app's containers with their data, then start again from an empty, migrated database
 */
export async function reset(args: string[]) {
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

  console.log(`🔄 Resetting ${appName}...\n`)

  console.log('🗑️  Removing containers and their data...')
  await compose(appName, 'down', '--volumes')

  await dockerUp(args)
  await dbMigrate(args)

  console.log(`\n✅ ${appName} has been reset!`)
}
