import type { Subprocess } from 'bun'

/** What `railpack.json` says a running container has: files of the build, settings, a command. */
export type Railpack = {
  deploy: {
    inputs: { step: string; include: string[] }[]
    startCommand: string
    variables?: Record<string, string>
  }
}

/** Drizzle's list of the migrations there are, next to their SQL; `when` is what it applies them by. */
export type MigrationJournal = { entries: { tag: string; when: number }[] }

export type Container = {
  appName: string
  /** Holds what the image ships, and nothing else of the checkout. */
  folder: string
  url: string
  databaseUrl: string
  logFile: string
  process: Subprocess
}
