// Run by reinstalled-app.test.ts as a process of its own: the App's id and key are read at load.
let installation: number | null = 1
let token = 'first'
let events = ['pull_request']
let slug = 'acme-reviewer'
let isRefusing = false
let leftOfTheHour = 5_000
const asked: string[] = []
const OTHER_APP = 'dependabot[bot]'

// Octokit gives GitHub seconds to get to know a token it has just made; here nobody waits for that.
const RealDate = Date
let later = 0
class LaterDate extends RealDate {
  constructor(at: string | number | Date = LaterDate.now()) {
    super(at)
  }
  static now = () => RealDate.now() + later
}
globalThis.Date = LaterDate as DateConstructor
const wait = globalThis.setTimeout
globalThis.setTimeout = Object.assign((done: () => void) => wait(done, 0), wait)
const seconds = (count: number) => {
  later += count * 1_000
}

const missing = () => Response.json({ message: 'Not Found' }, { status: 404 })

function github({ pathname }: URL, method: string, headers: Headers): Response {
  asked.push(pathname)
  if (isRefusing) seconds(10)
  if (pathname.endsWith('/installation')) {
    if (!installation) return missing()
    return Response.json({ id: installation, app_slug: slug, events })
  }
  if (pathname.endsWith('/access_tokens')) {
    if (pathname !== `/app/installations/${installation}/access_tokens`) return missing()
    return Response.json({ token, expires_at: '2099-01-01T00:00:00Z', permissions: {} })
  }
  if (isRefusing || !headers.get('authorization')?.endsWith(token)) {
    return Response.json({ message: 'Bad credentials' }, { status: 401 })
  }
  if (pathname === '/graphql') return Response.json({ data: { viewer: { login: token } } })
  if (pathname.endsWith('/pulls/404')) return missing()
  if (pathname.endsWith('/check-runs')) return Response.json({ id: 1, app: { slug } })
  if (pathname.endsWith('/issues/1/comments')) {
    return Response.json({ id: 1, user: { login: `${slug}[bot]`, type: 'Bot' } })
  }
  // Whoever opened the pull request, or wrote the comment or the review.
  if (method !== 'GET') return Response.json({ id: 1, user: { login: OTHER_APP, type: 'Bot' } })
  const side = { sha: token, ref: 'feature', repo: { full_name: 'acme/shop' } }
  return Response.json({ head: side, base: side, state: 'open', title: 'A pull request' })
}

globalThis.fetch = Object.assign(
  async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input)
    if (url.hostname !== 'api.github.com') throw new TypeError(`no network for ${url.hostname}`)
    const answer = github(url, init?.method ?? 'GET', new Headers(init?.headers))
    answer.headers.set('x-ratelimit-limit', '5000')
    answer.headers.set('x-ratelimit-remaining', String(leftOfTheHour))
    answer.headers.set('x-ratelimit-reset', String(Math.ceil(Date.now() / 1_000) + 600))
    return answer
  },
  { preconnect: () => {} },
)

const { fetchPrHead, octokitFor } = await import('../../src')
const { installationIdOf } = await import('../../src/review')
const { isSubscribed, pausedUntil } = await import('../../src/review/github')
const { isBotLogin } = await import('../../src/shared/bot')
const read = (owner = 'acme', prNumber = 1) =>
  fetchPrHead({ owner, repo: 'shop', prNumber }).then(
    ({ sha }) => sha,
    ({ status }: { status: number }) => status,
  )
const lookups = () => asked.filter((path) => path.endsWith('/installation')).length
const tokens = () => asked.filter((path) => path.endsWith('/access_tokens')).length
const told: Record<string, unknown> = {}

const isOwnName = () => isBotLogin(`${slug}[bot]`, 'code-whiskers')
const ownNames = [isOwnName()]
told.before = await read()
ownNames.push(isOwnName())
told.otherSpelling = [await read('ACME'), lookups()]
told.nothingThere = [await read('acme', 404), await read('acme', 404), lookups()]

const isPausedAfter = async (left: number, prNumber: number) => {
  leftOfTheHour = left
  await read('acme', prNumber)
  return pausedUntil('acme') !== null
}
told.paused = [
  await isPausedAfter(4_000, 1),
  await isPausedAfter(900, 404),
  await isPausedAfter(4_000, 1),
  await isPausedAfter(900, 1),
]

seconds(10)
installation = 2
token = 'second'
told.reinstalled = [await read(), lookups()]

const octokit = await octokitFor('acme', 'shop')
seconds(10)
installation = 3
token = 'third'
// Whoever holds the old client meanwhile, as a review does, gets there too.
told.heldClient = await octokit.graphql('query { viewer { login } }')
told.afterwards = [await read(), lookups()]

seconds(10)
token = 'fourth'
told.tokenRevoked = await read()

const hearsOfThreads = async () => {
  await read()
  return isSubscribed({ owner: 'acme', repo: 'shop' }, 'pull_request_review_thread')
}
events = ['pull_request', 'pull_request_review_thread']
slug = 'acme-cat'
told.events = [await hearsOfThreads()]
seconds(60 * 60)
told.events = [told.events, await hearsOfThreads()].flat()
told.ownNames = [...ownNames, isOwnName()]

const writes = async (route: string) => {
  const hour = await octokitFor('acme', 'shop')
  await hour.request(route.replace('/', '/repos/{owner}/{repo}/'), {
    owner: 'acme',
    repo: 'shop',
    issue_number: 1,
    pull_number: 1,
    comment_id: 1,
    review_id: 1,
  })
  return isOwnName()
}
slug = 'acme-owl'
told.ownNamesWritten = [isOwnName(), await writes('POST /check-runs')]
slug = 'acme-fox'
told.ownNamesWritten = [
  told.ownNamesWritten,
  isOwnName(),
  await writes('POST /issues/{issue_number}/comments'),
].flat()
told.ownNameKept = [
  await writes('POST /issues/{issue_number}/assignees'),
  await writes('PATCH /issues/comments/{comment_id}'),
  await writes('PUT /pulls/{pull_number}/reviews/{review_id}/dismissals'),
]
told.isOtherAppOurs = isBotLogin(OTHER_APP, 'code-whiskers')

isRefusing = true
const before = tokens()
told.refusedForGood = [await read(), tokens() - before]
isRefusing = false

seconds(10)
installation = null
token = 'nobody'
told.removed = await read()

installation = 5
const ids = [await installationIdOf('acme', 'shop')]
installation = 6
ids.push(await installationIdOf('acme', 'shop'))
ids.push(await installationIdOf('acme', 'shop', true))
ids.push(await installationIdOf('acme', 'shop'))
told.installationIds = ids

process.stdout.write(JSON.stringify(told))
process.exit(0)
