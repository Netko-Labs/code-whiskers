import { existsSync } from 'node:fs'
import * as path from 'node:path'
import {
  getAppDir,
  getAvailableApps,
  getRepositoryDir,
  parseAppArg,
  validateApp,
} from '../utils/apps'
import { getRootDir, loadEnvFile, run } from '../utils/shell'

/**
 * ✧･ﾟ: *✧･ﾟ:* DATABASE COMMANDS *:･ﾟ✧*:･ﾟ✧
 *
 * Drizzle database commands per app (◕‿◕✿)
 */

/**
 * Run Drizzle migrations for an app
 */
export async function dbMigrate(args: string[]) {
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

  const appDir = getAppDir(appName)
  const repoDir = getRepositoryDir(appName)
  const envFile = path.join(appDir, '.env')

  console.log(`🗃️  Running migrations for ${appName}...`)

  await run(['bun', 'run', `--env-file=${envFile}`, '--cwd', repoDir, 'db:migrate'], {
    cwd: getRootDir(),
  })

  console.log(`✅ Migrations for ${appName} completed!`)
}

/**
 * Generate Drizzle schema for an app
 */
export async function dbGenerate(args: string[]) {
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

  console.log(`🗃️  Generating schema for ${appName}...`)

  // drizzle-kit exits with 0 after any error, but only prints to stderr when there is one. It
  // needs the terminal to ask whether a column was renamed.
  const command = ['bun', 'run', '--silent', '--cwd', getRepositoryDir(appName), 'db:generate']
  const generating = Bun.spawn(command, { stdio: ['inherit', 'inherit', 'pipe'] })
  const complaint = await generating.stderr.text()
  if ((await generating.exited) !== 0 || complaint) {
    throw new Error(`drizzle-kit wrote no migration for ${appName}\n\n${complaint}`)
  }

  console.log(`✅ Schema generation for ${appName} completed!`)
}

/**
 * Push schema changes directly (no migration file)
 */
export async function dbPush(args: string[]) {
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

  const appDir = getAppDir(appName)
  const repoDir = getRepositoryDir(appName)
  const envFile = path.join(appDir, '.env')
  const appEnv = loadEnvFile(envFile)

  console.log(`🚀 Pushing schema changes for ${appName}...`)

  await run(['bunx', '--bun', 'drizzle-kit', 'push'], {
    cwd: repoDir,
    env: { ...appEnv, DOTENV_CONFIG_PATH: envFile },
  })

  console.log(`✅ Schema push for ${appName} completed!`)
}

/**
 * Open Drizzle Studio for an app
 */
export async function dbStudio(args: string[]) {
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

  const appDir = getAppDir(appName)
  const repoDir = getRepositoryDir(appName)
  const envPath = path.join(appDir, '.env')

  if (!existsSync(envPath)) {
    console.error(`❌ No .env file found for ${appName}`)
    process.exit(1)
  }

  console.log(`🔍 Opening Drizzle Studio for ${appName}...`)
  const env = loadEnvFile(envPath)

  await run(['bunx', 'drizzle-kit', 'studio'], {
    cwd: repoDir,
    env,
  })
}
