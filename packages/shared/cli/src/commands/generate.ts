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
 * Generate a new shared library using turbo gen
 */
export async function generateLib() {
  console.log('🏗️  Starting library generator...')

  await run(['turbo', 'gen', 'lib'], {
    cwd: getRootDir(),
  })

  console.log(`
✅ Library generated successfully!

Next steps:
1. Run 'bun install' to install dependencies
2. Start adding your library code in 'packages/shared/<lib-name>/src/'
`)
}
