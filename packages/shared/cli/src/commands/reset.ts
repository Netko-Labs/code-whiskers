import { requireApp } from '../utils/apps'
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
  const appName = requireApp(args)

  console.log(`🔄 Resetting ${appName}...\n`)

  console.log('🗑️  Removing containers and their data...')
  await compose(appName, 'down', '--volumes')

  await dockerUp(args)
  await dbMigrate(args)

  console.log(`\n✅ ${appName} has been reset!`)
}
