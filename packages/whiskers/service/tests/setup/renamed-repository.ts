// Run by renamed-repository.test.ts as a process of its own: the App's id and key are read at load.
const NAMES_OF_SHOP = ['shop', 'old-shop', 'first-shop']
const asked: string[] = []

const missing = () => Response.json({ message: 'Not Found' }, { status: 404 })

/** Acme's shop had other names. The App is installed at Acme, for the shop and nothing else. */
function github({ pathname }: URL, { repositories }: { repositories?: string[] }): Response {
  asked.push(pathname)
  if (pathname === '/app/installations') {
    return Response.json([{ id: 7, account: { id: 1, login: 'Acme', type: 'Organization' } }])
  }
  if (pathname === '/app/installations/7/access_tokens') {
    if (repositories?.some((name) => name !== 'shop')) return Response.json({}, { status: 422 })
    const token = repositories ? 'only the shop' : 'acme'
    return Response.json({ token, expires_at: '2099-01-01T00:00:00Z', permissions: {} })
  }
  const [, , owner, name = '', what, number] = pathname.toLowerCase().split('/')
  if (owner !== 'acme') return missing()
  if (what === 'installation') {
    return name === 'shop' ? Response.json({ id: 7, events: ['pull_request'] }) : missing()
  }
  const repository = NAMES_OF_SHOP.includes(name) ? 'shop' : name === 'secret' ? name : null
  if (!repository) return missing()
  if (!what) return Response.json({ name: repository, owner: { login: 'acme' } })
  const side = { sha: `${repository}-${number}`, ref: 'main', repo: { full_name: 'acme/shop' } }
  return Response.json({ head: side, base: side, state: 'open', title: 'A pull request' })
}

globalThis.fetch = Object.assign(
  async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input)
    if (url.hostname !== 'api.github.com') throw new TypeError(`no network for ${url.hostname}`)
    return github(url, typeof init?.body === 'string' ? JSON.parse(init.body) : {})
  },
  { preconnect: () => {} },
)

const { fetchPrHead } = await import('../../src')
const { readToken } = await import('../../src/review/github')
const read = async (owner: string, repo: string, prNumber = 1) => {
  const from = asked.length
  const answer = await fetchPrHead({ owner, repo, prNumber }).then(
    ({ sha }) => sha,
    ({ status }: { status: number }) => status,
  )
  return { answer, requests: asked.length - from }
}

process.stdout.write(
  JSON.stringify({
    today: await read('acme', 'shop'),
    before: await read('acme', 'old-shop', 2),
    beforeAgain: await read('Acme', 'Old-Shop', 3),
    withoutTheApp: await read('acme', 'secret'),
    gone: await read('acme', 'nothing'),
    elsewhere: await read('stranger', 'shop'),
    token: await readToken('acme', 'old-shop').catch(({ status }: { status: number }) => status),
  }),
)
process.exit(0)
