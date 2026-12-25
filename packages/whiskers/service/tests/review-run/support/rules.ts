import { CHECK_NAME } from '../../../src/review/constants'

/** What else GitHub holds of `acme/shop`. */
export const rules = {
  /** Branches that merge nothing before our check has passed, by a ruleset or as before those. */
  ruleset: new Set<string>(),
  protection: new Set<string>(),
  /** Who had GitHub merge a pull request by itself, by its number. */
  autoMerge: new Map<number, string>(),
}

export function resetRules(): void {
  for (const held of Object.values(rules)) held.clear()
}

const OUR_CHECK = {
  type: 'required_status_checks',
  parameters: { required_status_checks: [{ context: CHECK_NAME }] },
}

function branchAt(path: string): unknown {
  const [, isRule, branch = ''] = path.match(/(\/rules)?\/branches\/([^/]+)$/) ?? []
  if (isRule) return rules.ruleset.has(branch) ? [OUR_CHECK] : []
  const contexts = rules.protection.has(branch) ? [CHECK_NAME] : []
  return branch && { protection: { required_status_checks: { contexts } } }
}

/** `auto_merge` as GitHub says it with a pull request, which is how it is known who turned it on. */
function mergesItself(path: string): object | undefined {
  const number = Number(path.match(/\/pulls\/(\d+)$/)?.[1])
  const login = rules.autoMerge.get(number)
  return login ? { node_id: `${number}`, auto_merge: { enabled_by: { login } } } : undefined
}

function heed(mutation: string): void {
  if (!mutation.includes('disablePullRequestAutoMerge')) return
  rules.autoMerge.delete(Number(JSON.parse(mutation).variables.id))
}

type Answer = (input: string | URL | Request, init?: RequestInit) => Promise<Response>

/** GitHub's answers with what is held here. What it refuses stays refused. */
export const withRules =
  (answer: Answer): Answer =>
  async (input, init) => {
    const response = await answer(input, init)
    const { origin, pathname: path, href } = new URL(input instanceof Request ? input.url : input)
    if (origin !== 'https://api.github.com') return response
    const json = (body: unknown) =>
      Object.defineProperty(Response.json(body), 'url', { value: href })
    if (path === '/graphql' && response.ok) heed(String(init?.body))
    const branch = branchAt(path)
    if (branch) return (await response.clone().text()).includes('refused') ? response : json(branch)
    const added = mergesItself(path)
    const isDiff = !response.headers.get('content-type')?.includes('json')
    if (!added || !response.ok || isDiff) return response
    return json(Object.assign({}, await response.clone().json(), added))
  }
