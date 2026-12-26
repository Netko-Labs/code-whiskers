import * as fs from 'node:fs'
import * as path from 'node:path'
import { getAvailableApps } from '../utils/apps'
import { getRootDir, run } from '../utils/shell'

/**
 * ✧･ﾟ: *✧･ﾟ:* GENERATE COMMANDS *:･ﾟ✧*:･ﾟ✧
 *
 * Wrappers for turbo generators (◕‿◕✿)
 */

/**
 * Generate a new app using turbo gen, which asks for its name unless it is given here
 */
export async function generateApp([name]: string[]) {
  console.log('🏗️  Starting app generator...')

  const existing = getAvailableApps()
  await run(['turbo', 'gen', 'app', ...(name ? ['--args', name] : [])], { cwd: getRootDir() })
  const app = getAvailableApps().find((candidate) => !existing.includes(candidate))
  if (!app) throw new Error('the generator made no app')

  // The name decides how imports sort and where lines break, so the templates can't be formatted
  const generated = [`apps/${app}`, `packages/${app}`, `packages/configs/${app}-config`]
  await run(['biome', 'check', '--fix', 'package.json', ...generated], { cwd: getRootDir() })

  console.log(`
✅ ${app} is ready!

Next steps:
1. Run 'bun install' to install dependencies
2. Copy 'apps/${app}/sample.env' to 'apps/${app}/.env' and configure
3. Run 'bun run repo dev --app ${app}' to start its database, migrate it and start the development server

To deploy it, build from the repository root with RAILPACK_CONFIG_FILE=apps/${app}/railpack.json
and set in production what its sample.env lists.
`)
}

/**
 * The same for a shared package. `turbo gen` also ends with 0 when it was given up or refused
 */
export async function generateLib([name]: string[]) {
  console.log('🏗️  Starting library generator...')

  const shared = path.join(getRootDir(), 'packages/shared')
  const existing = fs.readdirSync(shared)
  const answers = name ? ['--args', name, 'A shared library'] : []
  await run(['turbo', 'gen', 'lib', ...answers], { cwd: getRootDir() })
  const lib = fs.readdirSync(shared).find((candidate) => !existing.includes(candidate))
  if (!lib) throw new Error('the generator made no library')

  console.log(`
✅ packages/shared/${lib} is ready!

Next steps:
1. Run 'bun install' to install dependencies
2. Say what it is for in its package.json, and add its code in 'packages/shared/${lib}/src/'
`)
}
