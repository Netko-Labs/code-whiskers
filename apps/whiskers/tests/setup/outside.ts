import { STUDIO_URL } from './constants'
import type { GithubWrite } from './types'

export const REPOSITORY = { id: 900, owner: { id: 90, login: 'acme' }, name: 'shop' }
/** What GitHub calls it now. The name above leads there after a rename. */
export const today = { name: REPOSITORY.name }
const REPO_PATH = `/repos/${REPOSITORY.owner.login}/${REPOSITORY.name}`
const PULL_PATH = new RegExp(`^${REPO_PATH}/pulls/(\\d+)$`)
/** Both names, before and after a rename. */
const isOurs = (path: string) =>
  [REPOSITORY.name, today.name].some((name) => path === `/repos/${REPOSITORY.owner.login}/${name}`)

/** What the worker wrote to GitHub, oldest first. */
export const written: GithubWrite[] = []
/** Writes GitHub refuses, as it does when the App lacks the permission for them. */
export const refused = new Set<string>()

/** The head of a pull request: its number, spelled as a commit. */
export const headOf = (number: number): string => `${number}`.padStart(40, '0')

const json = (body: unknown, status = 200) => Response.json(body, { status })
const notFound = () => json({ message: 'Not Found' }, 404)

function pullRequest(number: number) {
  const { id, owner, name } = REPOSITORY
  const repo = { id, full_name: `${owner.login}/${name}` }
  return {
    number,
    state: 'open',
    title: `Change ${number}`,
    body: '',
    user: { login: 'ana' },
    head: { ref: `change-${number}`, sha: headOf(number), repo },
    base: { ref: 'main', sha: headOf(0), repo },
    additions: 1,
    deletions: 0,
  }
}

async function write(request: Request, pathname: string): Promise<Response> {
  const call = `${request.method} ${pathname}`
  if (refused.has(call)) return json({ message: 'Resource not accessible by integration' }, 403)
  written.push({ call, body: (await request.json()) as GithubWrite['body'] })
  return json({ id: written.length }, 201)
}

async function github(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (pathname === `${REPO_PATH}/installation`) return json({ id: 1 })
  if (pathname === '/app/installations/1/access_tokens') {
    return json({ token: 't', expires_at: new Date(Date.now() + 3_600_000).toISOString() }, 201)
  }
  if (pathname === '/graphql') return json({ errors: [{ message: 'not served here' }] })
  if (pathname === '/app/installations') return json([{ id: 1, account: REPOSITORY.owner }])
  if (pathname === '/installation/repositories') {
    return json({ total_count: 1, repositories: [{ ...REPOSITORY, ...today }] })
  }
  if (request.method !== 'GET') return write(request, pathname)
  if (isOurs(pathname)) return json({ ...REPOSITORY, ...today })

  const number = pathname.match(PULL_PATH)?.[1]
  // The diff is never served, so every review ends there: no test gets as far as a model.
  const isDiff = request.headers.get('accept')?.includes('diff')
  return number && !isDiff ? json(pullRequest(Number(number))) : notFound()
}

/** Stands in for `fetch`: GitHub and studio are answered here, any other address is a mistake. */
export async function answerOutside(input: string | URL | Request, init?: RequestInit) {
  const request =
    input instanceof Request ? new Request(input, init) : new Request(String(input), init)
  const { origin, pathname } = new URL(request.url)
  if (origin === 'https://api.github.com') {
    // What `fetch` returns knows its address, and Octokit goes on to the next page by it.
    return Object.defineProperty(await github(request), 'url', { value: request.url })
  }
  if (origin !== STUDIO_URL) throw new Error(`a test tried to reach ${origin}`)
  if (pathname === '/api/internal/reviewer') return json({ settings: {}, credentials: {} })
  if (pathname === '/api/internal/repositories/renamed') return json({ ok: true })
  return pathname === '/api/internal/repository' ? json({ isWatched: true }) : notFound()
}
