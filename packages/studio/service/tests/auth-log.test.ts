import { expect, test } from 'bun:test'

const TOKEN = 'token-of-a-signed-in-person'

/** What studio prints as people come back and sign in while nothing answers at the database. */
async function printedWithoutDatabase(): Promise<string> {
  const studio = Bun.spawn(
    [process.execPath, `${import.meta.dir}/setup/session-without-database.ts`, TOKEN],
    {
      env: {
        NODE_ENV: 'production',
        AUTH_SECRET: 'secret-for-tests-of-thirty-two-characters',
        BASE_URL: 'https://studio.test',
        DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
        GITHUB_CLIENT_ID: 'id',
        GITHUB_CLIENT_SECRET: 'secret',
      },
      stdout: 'pipe',
      stderr: 'pipe',
    },
  )
  const printed = [studio.stdout, studio.stderr].map((stream) => new Response(stream).text())
  return (await Promise.all(printed)).join('\n')
}

test('a session that cannot be looked up is in the log with the reason, not with its token', async () => {
  const printed = await printedWithoutDatabase()
  expect(printed).toContain('from \\"session\\"')
  expect(printed).toContain('Failed to connect')
  expect(printed).not.toContain(TOKEN)
})
