import { generateKeyPairSync } from 'node:crypto'

/**
 * What a script of tests/setup prints as JSON, run where the worker has a GitHub App: its id and key
 * are read as the modules load, so they cannot be set from a test.
 */
export async function runAsApp(script: string): Promise<Record<string, unknown>> {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const key = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
  const worker = Bun.spawn([process.execPath, `${import.meta.dir}/../setup/${script}`], {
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
  return JSON.parse(await new Response(worker.stdout).text())
}
