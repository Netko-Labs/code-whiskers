import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { getAppDir, getAppPort, requireApp } from '../utils/apps'
import { loadEnvFile } from '../utils/shell'

/**
 * ✧･ﾟ: *✧･ﾟ:* INFO COMMAND *:･ﾟ✧*:･ﾟ✧
 *
 * Show detailed info about an app (◕‿◕✿)
 */

export const info = async (args: string[]) => {
  const appName = requireApp(args)

  const appDir = getAppDir(appName)
  const envPath = join(appDir, '.env')
  const pkgPath = join(appDir, 'package.json')

  console.log(`\nApp: ${appName}`)
  console.log(`Path: ${appDir}`)

  // Package info
  if (existsSync(pkgPath)) {
    const pkg = await Bun.file(pkgPath).json()
    console.log(`Version: ${pkg.version || 'N/A'}`)
    console.log(`Dependencies: ${Object.keys(pkg.dependencies || {}).length}`)
  }

  // Environment
  if (existsSync(envPath)) {
    const env = loadEnvFile(envPath)
    console.log('\nEnvironment:')
    console.log(`  PORT: ${getAppPort(appName, env)}`)
    console.log(`  DATABASE_URL: ${env.DATABASE_URL ? '✓ Set' : '✗ Missing'}`)
    console.log(`  AUTH_SECRET: ${env.AUTH_SECRET ? '✓ Set' : '✗ Missing'}`)
    console.log(`  INTERNAL_TOKEN: ${env.INTERNAL_TOKEN ? '✓ Set' : '✗ Missing'}`)
  } else {
    console.log('\nEnvironment: No .env file found')
  }

  // Docker services
  console.log(
    `\nDocker Compose: ${existsSync(join(appDir, 'compose.yml')) ? '✓ Found' : '✗ Not found'}`,
  )
}
