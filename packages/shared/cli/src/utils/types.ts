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

/** One request an app made to the outside. */
export type Sent = { method: string; url: string; body: string }

export type Outside = {
  /** What an app has to be started with to find it, and to trust it. */
  env: { HTTPS_PROXY: string; NODE_EXTRA_CA_CERTS: string }
  /** Where the apps can send to. */
  url: string
  /** On this machine: lists what they sent there, oldest first. */
  outboxUrl: string
  close: () => Promise<void>
}
