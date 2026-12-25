import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { getAppDir, requireApp } from '../utils/apps'
import { compose } from './docker'

/**
 * ✧･ﾟ: *✧･ﾟ:* LOGS COMMANDS *:･ﾟ✧*:･ﾟ✧
 *
 * View Docker container logs for an app (◕‿◕✿)
 */

/**
 * View Docker container logs for an app
 */
export async function logs(args: string[]) {
  const appName = requireApp(args)

  const follow = args.includes('--follow') || args.includes('-f')
  const serviceArg = args.find((a) => a.startsWith('--service='))
  const service = serviceArg?.split('=')[1]
  const tailArg = args.find((a) => a.startsWith('--tail='))
  const tail = tailArg?.split('=')[1] || '100'

  const appDir = getAppDir(appName)
  const composeFile = join(appDir, 'compose.yml')

  if (!existsSync(composeFile)) {
    console.error(`❌ No compose.yml found for ${appName}`)
    process.exit(1)
  }

  const command = ['logs', `--tail=${tail}`]

  if (follow) {
    command.push('-f')
  }

  if (service) {
    command.push(service)
  }

  console.log(`📋 Showing logs for ${appName}${service ? ` (${service})` : ''}...\n`)

  await compose(appName, ...command)
}
