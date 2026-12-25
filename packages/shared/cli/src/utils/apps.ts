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

export function parseAppArg(args: string[]): string | null {
  const appIndex = args.indexOf('--app')
  if (appIndex === -1 || appIndex === args.length - 1) {
    return null
  }
  return args[appIndex + 1] ?? null
}

/** The app `--app` names. Without one, or without an app of that name, the program ends here. */
export function requireApp(args: string[]): string {
  const appName = parseAppArg(args)
  const apps = getAvailableApps()
  if (appName && apps.includes(appName)) return appName

  console.error(
    appName ? `❌ App "${appName}" not found` : '❌ Please specify an app with --app <name>',
  )
  console.log(`Available apps: ${apps.join(', ')}`)
  process.exit(1)
}

export function getAppDir(appName: string): string {
  return path.join(getRootDir(), 'apps', appName)
}

export function getAppPackageDir(appName: string): string {
  return path.join(getRootDir(), 'packages', appName)
}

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
