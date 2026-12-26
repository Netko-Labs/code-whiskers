import { expect, test } from 'bun:test'

// As in production: srvx answers the signal by closing the server, and Nitro then runs the hooks.
const SERVER = `
  const { default: shutdown } = await import('${import.meta.dir}/plugins/shutdown.ts')
  const { sleepUntilStop } = await import('@code-whiskers/studio-service')
  const closing = []
  shutdown({ hooks: { hook: (_name, close) => closing.push(close) } })
  process.on('SIGTERM', async () => { for (const close of closing) await close() })
  setInterval(() => undefined, 60_000)
  sleepUntilStop(60_000).then(() => console.log('no longer waiting'))
  console.log('ready')
`

test('told to stop, a server ends every wait and leaves, whatever else has a timer in it', async () => {
  const server = Bun.spawn([process.execPath, '--no-env-file', '-e', SERVER], {
    cwd: import.meta.dir,
    env: { PATH: process.env.PATH ?? '', DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none' },
    stdout: 'pipe',
  })
  const said = server.stdout.getReader()
  await said.read()
  const spoken = said.read().then(({ value }) => new TextDecoder().decode(value))
  server.kill('SIGTERM')

  const patience = Bun.sleep(3_000).then(() => 'still there')
  const outcome = [
    await Promise.race([spoken, patience]),
    await Promise.race([server.exited, patience]),
  ]
  server.kill('SIGKILL')
  expect(outcome).toEqual(['no longer waiting\n', 0])
})
