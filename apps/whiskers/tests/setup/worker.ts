import { mock } from 'bun:test'
import { generateKeyPairSync } from 'node:crypto'
import { migrateTestDatabase, startTestDatabase } from '@code-whiskers/test-db'
import { INTERNAL_TOKEN, STUDIO_URL, WEBHOOK_SECRET } from './constants'
import { logged } from './logged'
import { answerOutside } from './outside'

const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
})

// Bun has already read this app's .env, so every value that would reach a real service is replaced.
Object.assign(process.env, {
  GITHUB_APP_ID: '1',
  GITHUB_APP_PRIVATE_KEY_B64: Buffer.from(privateKey).toString('base64'),
  GITHUB_BOT_HANDLE: 'code-whiskers',
  GITHUB_TOKEN: '',
  GITHUB_WEBHOOK_SECRET: WEBHOOK_SECRET,
  INTERNAL_TOKEN,
  WEB_BASE_URL: STUDIO_URL,
  REVIEW_PROVIDER: 'openrouter',
  MENTION_PROVIDER: 'openrouter',
  OPENROUTER_API_KEY: '',
  OPENAI_API_KEY: '',
  AI_GATEWAY_API_KEY: '',
  ANTHROPIC_API_KEY: '',
  CLAUDE_CODE_OAUTH_TOKEN: '',
  SENTRY_DSN: '',
})

const line =
  (level: string) =>
  (fields: unknown, message = '') =>
    logged.push({ level, message, fields: JSON.stringify(fields) })
const logger = Object.fromEntries(
  ['fatal', 'error', 'warn', 'info', 'debug', 'trace'].map((level) => [level, line(level)]),
)
mock.module('@code-whiskers/logger', () => ({
  default: logger,
  logger,
  createLogger: () => logger,
}))

// Octokit keeps a second between writes and three between comments; nobody is at the other end here.
const octokit = await import('octokit')
const Octokit = octokit.Octokit.defaults({ throttle: { enabled: false } })
mock.module('octokit', () => ({ ...octokit, Octokit, App: octokit.App.defaults({ Octokit }) }))
globalThis.fetch = Object.assign(answerOutside, { preconnect: () => {} })

await startTestDatabase()
const { db } = await import('@code-whiskers/whiskers-repository')
await migrateTestDatabase(
  db,
  `${import.meta.dir}/../../../../packages/whiskers/repository/src/db/drizzle`,
)
