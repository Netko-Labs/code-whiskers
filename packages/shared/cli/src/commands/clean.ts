import { existsSync, rmSync } from 'node:fs'
import * as path from 'node:path'
import { getWorkspaceDirs } from '../utils/apps'
import { getRootDir } from '../utils/shell'

/**
 * ✧･ﾟ: *✧･ﾟ:* CLEAN COMMANDS *:･ﾟ✧*:･ﾟ✧
 *
 * Clean build artifacts from the monorepo (◕‿◕✿)
 */

const ARTIFACTS = [
  '.output',
  '.nitro',
  'dist',
  '.turbo',
  'tsconfig.tsbuildinfo',
  'node_modules/.cache',
  'node_modules/.vite',
]

/**
 * Remove what builds leave behind, package by package. Installed dependencies stay: they carry a
 * `dist` of their own.
 */
export async function clean() {
  console.log('🧹 Cleaning build artifacts...\n')

  const rootDir = getRootDir()
  const targets = getWorkspaceDirs()
    .flatMap((dir) => ARTIFACTS.map((artifact) => path.join(dir, artifact)))
    .filter((target) => existsSync(target))

  for (const target of targets) {
    rmSync(target, { recursive: true, force: true })
    console.log(`  Removed: ${path.relative(rootDir, target)}`)
  }

  console.log(targets.length > 0 ? '\n✅ Done!' : '✅ Nothing to clean')
}
