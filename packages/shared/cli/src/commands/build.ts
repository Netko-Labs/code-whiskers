import * as fs from 'node:fs'
import * as path from 'node:path'
import {
  getAppDir,
  getAppKind,
  getAvailableApps,
  getOutDir,
  getRepositoryDir,
  parseAppArg,
  validateApp,
} from '../utils/apps'
import { bundleClaudeBinary } from '../utils/native'
import { loadEnvFile, run } from '../utils/shell'
import type { MigrationJournal } from '../utils/types'

/**
 * ✧･ﾟ: *✧･ﾟ:* BUILD COMMAND *:･ﾟ✧*:･ﾟ✧
 *
 * Build an app for production (◕‿◕✿)
 */

/**
 * Build an app for production. Vite apps run `vite build` (Nitro -> .output);
 * headless server apps bundle their entry with `bun build` (-> dist). Both get
 * a self-contained `{out}/migrate/migrate.js` + drizzle folder, which the railpack start
 * command runs before the server.
 */
export async function build(args: string[]) {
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
  const envFile = path.join(appDir, '.env')
  const appEnv = loadEnvFile(envFile)
  const kind = getAppKind(appName)

  console.log(`📦 Building ${appName} for production...`)

  const outDir = getOutDir(appName)
  const command =
    kind === 'vite'
      ? ['bun', '--bun', 'vite', 'build']
      : ['bun', 'build', 'src/index.ts', '--outdir', outDir, '--target', 'bun']

  // A dev NODE_ENV in .env would make Vite emit a development SSR bundle
  await run(command, {
    cwd: appDir,
    env: { ...appEnv, NODE_ENV: 'production' },
  })

  await bundleMigrations(appName, path.join(appDir, outDir))
  if (kind === 'server') {
    bundleClaudeBinary(appName, path.join(appDir, outDir))
  }

  console.log(`✅ Build for ${appName} completed!`)
}

/**
 * Always emits `{out}/migrate/migrate.js`, even for an app that owns no
 * migrations: the start command runs it unconditionally, so a missing file is a
 * container that never boots.
 */
async function bundleMigrations(appName: string, outDir: string) {
  const dbDir = path.join(getRepositoryDir(appName), 'src', 'db')
  const entry = path.join(dbDir, 'migrate.ts')
  const migrateOut = path.join(outDir, 'migrate')

  if (!fs.existsSync(entry)) {
    fs.mkdirSync(migrateOut, { recursive: true })
    fs.writeFileSync(
      path.join(migrateOut, 'migrate.js'),
      `console.log('${appName} owns no migrations — nothing to apply.')\n`,
    )
    console.log(`🗃️  ${appName} owns no migrations — wrote a no-op migrate entry.`)
    return
  }

  const drizzleDir = path.join(dbDir, 'drizzle')
  assertJournalApplies(drizzleDir)

  console.log(`🗃️  Bundling migrations into ${path.relative(process.cwd(), migrateOut)}...`)
  await run(['bun', 'build', entry, '--outdir', migrateOut, '--target', 'bun'])
  fs.cpSync(drizzleDir, path.join(migrateOut, 'drizzle'), { recursive: true })
}

/**
 * A journal entry without its .sql builds fine and only fails when the container boots. One stamped
 * earlier than the entry before it, as after two branches meet, does not even fail: a database that
 * has the other one skips it, and the server starts without it. Fail the build instead.
 */
function assertJournalApplies(drizzleDir: string) {
  const { entries } = JSON.parse(
    fs.readFileSync(path.join(drizzleDir, 'meta', '_journal.json'), 'utf8'),
  ) as MigrationJournal
  const missing = entries
    .map((entry) => `${entry.tag}.sql`)
    .filter((file) => !fs.existsSync(path.join(drizzleDir, file)))
  const skipped = entries
    .filter(({ when }, at) => entries.slice(0, at).some((earlier) => earlier.when >= when))
    .map((entry) => entry.tag)
  if (missing.length === 0 && skipped.length === 0) return

  if (missing.length > 0) {
    console.error(`❌ Migration journal lists files that do not exist: ${missing.join(', ')}`)
  }
  if (skipped.length > 0) {
    console.error(
      `❌ Migrations stamped before one they come after, which a deploy would skip: ${skipped.join(', ')}. Generate them again.`,
    )
  }
  process.exit(1)
}
