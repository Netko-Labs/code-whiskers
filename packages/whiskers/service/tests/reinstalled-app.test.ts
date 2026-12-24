import { expect, test } from 'bun:test'
import { generateKeyPairSync } from 'node:crypto'

const WORKER_LIMIT_MS = 20_000

test(
  'a minute after the App was removed and installed again, GitHub answers',
  async () => {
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
    const answers = await new Response(worker.stdout).text()
    expect(JSON.parse(answers)).toEqual(['head-1', 'head-2'])
  },
  WORKER_LIMIT_MS,
)
