// Run by reinstalled-app.test.ts as a process of its own: the App's id and key are read at load.
let installation = 1

function github({ pathname }: URL, headers: Headers): Response {
  if (pathname.endsWith('/installation')) return Response.json({ id: installation })
  if (pathname === `/app/installations/${installation}/access_tokens`) {
    const expiry = { expires_at: '2099-01-01T00:00:00Z', permissions: {} }
    return Response.json({ token: `token-${installation}`, ...expiry }, { status: 201 })
  }
  if (!headers.get('authorization')?.endsWith(`token-${installation}`)) {
    return Response.json({ message: 'Bad credentials' }, { status: 401 })
  }
  const side = { sha: `head-${installation}`, ref: 'feature', repo: { full_name: 'acme/shop' } }
  return Response.json({ head: side, base: side, state: 'open', title: 'A pull request' })
}

globalThis.fetch = Object.assign(
  async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input)
    if (url.hostname !== 'api.github.com') throw new TypeError(`no network for ${url.hostname}`)
    return github(url, new Headers(init?.headers))
  },
  { preconnect: () => {} },
)

const { fetchPrHead } = await import('../../src')
const read = () =>
  fetchPrHead({ owner: 'acme', repo: 'shop', prNumber: 1 }).then(
    ({ sha }) => sha,
    ({ status }: { status: number }) => status,
  )

const before = await read()
installation = 2
const realNow = Date.now
Date.now = () => realNow() + 60_000
process.stdout.write(JSON.stringify([before, await read()]))
process.exit(0)
