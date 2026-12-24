import type { Subprocess } from 'bun'

/** What `railpack.json` says a running container has: files of the build, settings, a command. */
export type Railpack = {
  deploy: {
    inputs: { step: string; include: string[] }[]
    startCommand: string
    variables?: Record<string, string>
  }
}

export type Container = {
  appName: string
  url: string
  logFile: string
  process: Subprocess
}
