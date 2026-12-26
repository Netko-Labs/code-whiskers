import { expect, test } from 'bun:test'

const DNS_LIMIT = 'BUN_CONFIG_DNS_TIME_TO_LIVE_SECONDS'
/** Coolify waits 5 seconds for a healthy container, then 5 for its proxy, and stops the old one. */
const BOTH_THERE_SECONDS = 10

const CALLER = `
  const server = Bun.serve({ port: 0, fetch: () => new Response() })
  const ask = () => fetch('http://localhost:' + server.port, { headers: { connection: 'close' } })
  await ask()
  const { cacheMisses } = Bun.dns.getCacheStats()
  while (Bun.dns.getCacheStats().cacheMisses === cacheMisses) {
    await Bun.sleep(100)
    await ask()
  }
  console.log('looked up again')
  process.exit(0)
`

test('studio looks the worker up again while a deploy still has the old one beside the new', async () => {
  const { deploy } = await Bun.file(new URL('../../railpack.json', import.meta.url)).json()
  expect(Number(deploy.variables[DNS_LIMIT])).toBeWithin(1, BOTH_THERE_SECONDS)

  const caller = Bun.spawn([process.execPath, '--no-env-file', '-e', CALLER], {
    env: { PATH: process.env.PATH ?? '', [DNS_LIMIT]: '1' },
    stdout: 'pipe',
  })
  const patience = Bun.sleep(10_000).then(() => 'kept the first answer')
  const outcome = await Promise.race([new Response(caller.stdout).text(), patience])
  caller.kill('SIGKILL')
  expect(outcome).toBe('looked up again\n')
})
