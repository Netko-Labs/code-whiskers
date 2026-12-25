import { spyOn } from 'bun:test'
import * as client from '../../src/review/github/client'
import { rewrite } from './rewrite'

type Params = Record<string, unknown>
type Answer = ((params: Params) => unknown) | object | string
type Call = (call: string, params: Params) => Promise<unknown>

/** `isUnchanged`: answered with a 304, which GitHub does not count. */
export type GithubCall = { route: string; params: Params; isUnchanged?: boolean }

export type FakeGithub = {
  calls: GithubCall[]
  /** The calls made to one route, in order. */
  to: (route: string) => Params[]
}

/** A base branch that asks for nothing, unless a test says otherwise. */
const NO_RULES: Record<string, Answer> = {
  'GET /repos/{owner}/{repo}/rules/branches/{branch}': [],
  'GET /repos/{owner}/{repo}/branches/{branch}': {},
}

/** What GitHub throws for a request it refuses. */
export function httpError(status: number, message = `HTTP ${status}`): Error {
  return Object.assign(new Error(message), { name: 'HttpError', status })
}

const unlessRefused =
  (send: Call, isRefused: (call: string) => boolean, status: number): Call =>
  async (call, params) => {
    if (isRefused(call)) throw httpError(status)
    return await send(call, params)
  }

/**
 * From now on the calls `isRefused` picks, by route or by the text of a GraphQL question, get this
 * status, until the function it returns is called.
 */
export async function refuseCalls(
  isRefused: (call: string) => boolean,
  status: number,
): Promise<() => void> {
  const octokit = await client.octokitFor('acme', 'shop')
  const refusing = {
    ...octokit,
    request: unlessRefused(octokit.request as Call, isRefused, status),
    graphql: unlessRefused(octokit.graphql as Call, isRefused, status),
  }
  const reach = spyOn(client, 'octokitFor').mockResolvedValue(refusing as never)
  return () => void reach.mockResolvedValue(octokit)
}

/** The next call `isHeld` picks reaches GitHub only when the function this returns is called. */
export async function holdCall(isHeld: (call: string) => boolean) {
  const octokit = await client.octokitFor('acme', 'shop')
  const { promise, resolve: release } = Promise.withResolvers<void>()
  let isOnItsWay = false
  const inTime =
    (send: Call): Call =>
    async (call, params) => {
      if (!isOnItsWay && isHeld(call)) {
        isOnItsWay = true
        await promise
      }
      return await send(call, params)
    }
  const holding = {
    ...octokit,
    request: inTime(octokit.request as Call),
    graphql: inTime(octokit.graphql as Call),
  }
  spyOn(client, 'octokitFor').mockResolvedValue(holding as never)
  return { release, isOnItsWay: () => isOnItsWay }
}

/** GraphQL gives the fields it was asked for and no others. */
const askedFor = (query: string, data: unknown): unknown =>
  JSON.parse(
    JSON.stringify(data, (field, value) =>
      /^\d*$/.test(field) || new RegExp(`\\b${field}\\b`).test(query) ? value : undefined,
    ) ?? 'null',
  )

/**
 * Stands in for every octokit the review uses: `routes` answers REST calls by route and GraphQL
 * by the name of the field asked for. A route with no answer fails the test that reached it.
 */
export function fakeGithub(answers: Record<string, Answer>): FakeGithub {
  const routes = { ...NO_RULES, ...answers }
  const calls: GithubCall[] = []
  const answer = async (route: string, params: Params) => {
    calls.push({ route, params })
    if (!(route in routes)) throw new Error(`no fake answer for ${route}`)
    const given = routes[route]
    return typeof given === 'function' ? await given(params) : given
  }
  const request = async (route: string, params: Params) => {
    const data = await answer(route, params)
    const etag = `"${Bun.hash(JSON.stringify(data) ?? '')}"`
    const { 'if-none-match': known } = (params?.headers ?? {}) as Record<string, string>
    if (known !== etag) return { data, headers: { etag } }
    rewrite(
      calls.findLast((call) => call.params === params),
      { isUnchanged: true },
    )
    throw httpError(304)
  }
  const octokit = {
    request,
    // Octokit gives the list alone, also where GitHub wraps it: `{ total_count, check_runs }`.
    paginate: async (route: string, params: Params) => {
      const page = await answer(route, params)
      return Array.isArray(page) ? page : Object.values(page as object).find(Array.isArray)
    },
    graphql: async (query: string, variables: Params) => {
      const field = Object.keys(routes).find((name) => /^\w+$/.test(name) && query.includes(name))
      return askedFor(query, await answer(field ?? query, variables))
    },
  }
  spyOn(client, 'octokitFor').mockResolvedValue(octokit as never)
  spyOn(client, 'installationIdOf').mockResolvedValue(77)
  return {
    calls,
    to: (route) => calls.filter((call) => call.route === route).map((call) => call.params),
  }
}
