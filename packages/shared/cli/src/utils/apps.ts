import * as fs from 'node:fs'
import * as path from 'node:path'
import { Glob } from 'bun'
import { getRootDir } from './shell'

/** What each kind of app listens on when neither its `.env` nor portless names a port. */
const DEFAULT_PORTS = { vite: 3000, server: 3002 } as const

/**
 * ✧･ﾟ: *✧･ﾟ:* APP UTILITIES *:･ﾟ✧*:･ﾟ✧
 *
 * Helpers for discovering and validating apps (◕‿◕✿)
 */

/**
 * Get list of available apps in the monorepo
 */
export function getAvailableApps(): string[] {
  const rootDir = getRootDir()
  const appsDir = path.join(rootDir, 'apps')

  if (!fs.existsSync(appsDir)) {
    return []
  }

  return fs.readdirSync(appsDir).filter((name) => {
    const appPath = path.join(appsDir, name)
    return fs.statSync(appPath).isDirectory() && fs.existsSync(path.join(appPath, 'package.json'))
  })
}

/**
 * Validate that an app exists
 */
export function validateApp(appName: string): boolean {
  const apps = getAvailableApps()
  return apps.includes(appName)
}

/**
 * Parse --app flag from args
 */
export function parseAppArg(args: string[]): string | null {
  const appIndex = args.indexOf('--app')
  if (appIndex === -1 || appIndex === args.length - 1) {
    return null
  }
  return args[appIndex + 1] ?? null
}

/**
 * Get app directory path
 */
export function getAppDir(appName: string): string {
  return path.join(getRootDir(), 'apps', appName)
}

/**
 * Get app package directory path
 */
export function getAppPackageDir(appName: string): string {
  return path.join(getRootDir(), 'packages', appName)
}

/**
 * Get repository package directory path
 */
export function getRepositoryDir(appName: string): string {
  return path.join(getAppPackageDir(appName), 'repository')
}

/**
 * Detect an app's kind: a Vite/TanStack frontend, or a headless Bun server
 * (e.g. the whiskers worker). Presence of a vite.config.ts => 'vite'.
 */
export function getAppKind(appName: string): 'vite' | 'server' {
  return fs.existsSync(path.join(getAppDir(appName), 'vite.config.ts')) ? 'vite' : 'server'
}

/**
 * Where an app's build ends up, inside the app directory
 */
export function getOutDir(appName: string): string {
  return getAppKind(appName) === 'vite' ? '.output' : 'dist'
}

/**
 * The port an app listens on without portless
 */
export function getAppPort(appName: string, appEnv: Record<string, string>): number {
  return Number(appEnv.PORT || process.env.PORT || DEFAULT_PORTS[getAppKind(appName)])
}

/**
 * The repository root and every workspace package in it
 */
export function getWorkspaceDirs(): string[] {
  const rootDir = getRootDir()
  const { workspaces } = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'),
  ) as { workspaces: string[] }
  const packages = workspaces.flatMap((pattern) => [
    ...new Glob(`${pattern}/package.json`).scanSync({ cwd: rootDir }),
  ])
  return [rootDir, ...packages.map((file) => path.join(rootDir, path.dirname(file)))]
}
