import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { $ } from 'bun'

/**
 * ✧･ﾟ: *✧･ﾟ:* SHELL UTILITIES *:･ﾟ✧*:･ﾟ✧
 *
 * Bun shell helpers for running commands (◕‿◕✿)
 */

/**
 * Load environment variables from a .env file
 */
export function loadEnvFile(envFilePath: string): Record<string, string> {
  if (!fs.existsSync(envFilePath)) {
    return {}
  }

  const content = fs.readFileSync(envFilePath, 'utf-8')
  const env: Record<string, string> = {}

  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    // Skip empty lines and comments
    if (!trimmed || trimmed.startsWith('#')) continue

    const [key, ...valueParts] = trimmed.split('=')
    if (key) {
      let value = valueParts.join('=')
      // Remove surrounding quotes if present
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }
      env[key] = value
    }
  }

  return env
}

/**
 * Run a shell command with output streaming to console
 */
export async function run(
  command: string[],
  options?: { cwd?: string; env?: Record<string, string> },
) {
  const proc = Bun.spawn(command, {
    cwd: options?.cwd,
    env: { ...process.env, ...options?.env },
    stdout: 'inherit',
    stderr: 'inherit',
    stdin: 'inherit',
  })

  const exitCode = await proc.exited
  if (exitCode !== 0) {
    throw new Error(`Command failed with exit code ${exitCode}: ${command.join(' ')}`)
  }
}

/**
 * Resolves to the exit code to leave with when someone stops this process. It goes on listening:
 * `bun run` passes on a signal the terminal has sent already, and the second must not end the
 * cleaning the first one began.
 */
export function stopRequest(): Promise<number> {
  return new Promise((resolve) => {
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
      process.on(signal, () => resolve(128 + os.constants.signals[signal]))
    }
  })
}

/**
 * Run a shell command and return output
 */
export async function runQuiet(command: string[], options?: { cwd?: string }) {
  const result = await $`${command}`.cwd(options?.cwd ?? process.cwd()).quiet()
  return result.text()
}

/**
 * Find process ID running on a specific port
 */
export async function findProcessOnPort(port: number): Promise<string | null> {
  try {
    // The listener only: a browser tab still connected to the port is a match for lsof too
    const result = await $`lsof -ti ${`tcp:${port}`} -sTCP:LISTEN`.quiet()
    const pid = result.text().trim()
    return pid || null
  } catch {
    return null
  }
}

/**
 * Kill a process by PID
 */
export async function killProcess(pid: string): Promise<boolean> {
  try {
    await $`kill -9 ${pid}`.quiet()
    return true
  } catch {
    return false
  }
}

/**
 * Whether a process runs in a folder of this repository
 */
async function isFromHere(pid: string): Promise<boolean> {
  const fields = await $`lsof -a -p ${pid} -d cwd -Fn`.nothrow().quiet().text()
  const folder = fields.match(/^n(.+)$/m)?.[1]
  return folder !== undefined && !path.relative(getRootDir(), folder).startsWith('..')
}

/**
 * Kill the process on a port when it was started in this repository. Any other keeps its port.
 */
export async function killProcessOnPort(port: number): Promise<boolean> {
  const pid = await findProcessOnPort(port)
  if (!pid) {
    return false
  }
  if (!(await isFromHere(pid))) {
    throw new Error(
      `Port ${port} is in use by another program (PID: ${pid}). Stop it, or set PORT in the app's .env`,
    )
  }

  console.log(`⚠️  Found process (PID: ${pid}) running on port ${port}, killing it...`)
  const killed = await killProcess(pid)

  if (killed) {
    console.log('✅ Process killed successfully')
    // Wait a bit for the port to be released
    await new Promise((resolve) => setTimeout(resolve, 1000))
    return true
  }

  console.log('❌ Failed to kill process')
  return false
}

/**
 * Get the root directory of the monorepo
 */
export function getRootDir(): string {
  // This file is at packages/shared/cli/src/utils/shell.ts
  // Go up: utils -> src -> cli -> shared -> packages -> root (5 levels)
  const thisDir = new URL('.', import.meta.url).pathname
  return path.resolve(thisDir, '..', '..', '..', '..', '..')
}
