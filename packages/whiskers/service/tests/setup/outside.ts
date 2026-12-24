import { mock } from 'bun:test'
import { generateKeyPairSync } from 'node:crypto'

const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
})

// Before anything reads them: a GitHub App of nobody's, and none of the developer's credentials.
Object.assign(process.env, {
  LOG_LEVEL: process.env.LOG_LEVEL ?? 'silent',
  GITHUB_APP_ID: '1',
  GITHUB_APP_PRIVATE_KEY_B64: Buffer.from(privateKey).toString('base64'),
  GITHUB_BOT_HANDLE: 'code-whiskers',
  GITHUB_TOKEN: '',
  REVIEW_PROVIDER: 'openrouter',
  MENTION_PROVIDER: 'openrouter',
  OPENROUTER_API_KEY: '',
  OPENAI_API_KEY: '',
  AI_GATEWAY_API_KEY: '',
  ANTHROPIC_API_KEY: '',
  SENTRY_DSN: '',
})

// Octokit keeps a second between writes and tries a refused one again; nobody is there to spare.
const octokit = await import('octokit')
const Octokit = octokit.Octokit.defaults({
  throttle: { enabled: false },
  retry: { enabled: false },
})
mock.module('octokit', () => ({ ...octokit, Octokit, App: octokit.App.defaults({ Octokit }) }))

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])
const reach = globalThis.fetch
globalThis.fetch = Object.assign(
  async (input: string | URL | Request, init?: RequestInit) => {
    const { hostname } = new URL(input instanceof Request ? input.url : input)
    if (!LOCAL_HOSTS.has(hostname)) throw new Error(`a test tried to reach ${hostname}`)
    return await reach(input, init)
  },
  { preconnect: reach.preconnect },
)
