import { beforeAll, describe, expect, test } from 'bun:test'
import { generateKeyPairSync } from 'node:crypto'

const WORKER_LIMIT_MS = 20_000
let told: Record<string, unknown>

beforeAll(async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const key = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
  const worker = Bun.spawn([process.execPath, `${import.meta.dir}/setup/reinstalled-app.ts`], {
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
      GITHUB_APP_ID: '1',
      GITHUB_APP_PRIVATE_KEY_B64: btoa(key),
    },
    stdout: 'pipe',
    stderr: 'inherit',
  })
  told = JSON.parse(await new Response(worker.stdout).text())
}, WORKER_LIMIT_MS)

describe('the client of a repository', () => {
  test('is the same one however its name is spelled', () => {
    expect(told.before).toBe('first')
    expect(told.otherSpelling).toEqual(['first', 1])
  })

  test('is not doubted for a 404 right after GitHub named the installation', () => {
    expect(told.nothingThere).toEqual([404, 404, 1])
  })

  test('answers at once after the App was removed and installed again', () => {
    expect(told.reinstalled).toEqual(['second', 2])
  })

  test('that somebody still holds then answers too, and is replaced for the next', () => {
    expect(told.heldClient).toEqual({ viewer: { login: 'third' } })
    expect(told.afterwards).toEqual(['third', 3])
  })

  test('gets a new token when GitHub no longer takes the one it has', () => {
    expect(told.tokenRevoked).toBe('fourth')
  })

  test('gives up with what GitHub said when the App is gone for good', () => {
    expect(told.removed).toBe(401)
  })
})

test('the installation of a repository is remembered until GitHub is to be asked again', () => {
  expect(told.installationIds).toEqual([5, 5, 6, 6])
})
