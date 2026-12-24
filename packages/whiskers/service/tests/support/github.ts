import { spyOn } from 'bun:test'
import * as client from '../../src/review/github/client'

type Params = Record<string, unknown>
type Answer = ((params: Params) => unknown) | object | string

export type GithubCall = { route: string; params: Params }

export type FakeGithub = {
  calls: GithubCall[]
  /** The calls made to one route, in order. */
  to: (route: string) => Params[]
}

/** What GitHub throws for a request it refuses. */
export function httpError(status: number, message = `HTTP ${status}`): Error {
  return Object.assign(new Error(message), { name: 'HttpError', status })
}

/** From now on the calls `isRefused` picks get this status, until the function it returns is called. */
export async function refuseCalls(
  isRefused: (route: string) => boolean,
  status: number,
): Promise<() => void> {
  const octokit = await client.octokitFor('acme', 'shop')
  const request = octokit.request as (route: string, params: Params) => Promise<unknown>
  const refusing = {
    ...octokit,
    request: async (route: string, params: Params) => {
      if (isRefused(route)) throw httpError(status)
      return await request(route, params)
    },
  }
  const reach = spyOn(client, 'octokitFor').mockResolvedValue(refusing as never)
  return () => void reach.mockResolvedValue(octokit)
}

/** The next call `isHeld` picks reaches GitHub only when the function this returns is called. */
export async function holdCall(isHeld: (route: string) => boolean) {
  const octokit = await client.octokitFor('acme', 'shop')
  const request = octokit.request as (route: string, params: Params) => Promise<unknown>
  const { promise, resolve: release } = Promise.withResolvers<void>()
  let isOnItsWay = false
  const holding = {
    ...octokit,
    request: async (route: string, params: Params) => {
      if (!isOnItsWay && isHeld(route)) {
        isOnItsWay = true
        await promise
      }
      return await request(route, params)
    },
  }
  spyOn(client, 'octokitFor').mockResolvedValue(holding as never)
  return { release, isOnItsWay: () => isOnItsWay }
}

/**
 * Stands in for every octokit the review uses: `routes` answers REST calls by route and GraphQL
 * by the name of the field asked for. A route with no answer fails the test that reached it.
 */
export function fakeGithub(routes: Record<string, Answer>): FakeGithub {
  const calls: GithubCall[] = []
  const answer = async (route: string, params: Params) => {
    calls.push({ route, params })
    if (!(route in routes)) throw new Error(`no fake answer for ${route}`)
    const given = routes[route]
    return typeof given === 'function' ? await given(params) : given
  }
  const octokit = {
    request: async (route: string, params: Params) => ({ data: await answer(route, params) }),
    // Octokit gives the list alone, also where GitHub wraps it: `{ total_count, check_runs }`.
    paginate: async (route: string, params: Params) => {
      const page = await answer(route, params)
      return Array.isArray(page) ? page : Object.values(page as object).find(Array.isArray)
    },
    graphql: async (query: string, variables: Params) => {
      const field = Object.keys(routes).find((name) => /^\w+$/.test(name) && query.includes(name))
      return await answer(field ?? query, variables)
    },
  }
  spyOn(client, 'octokitFor').mockResolvedValue(octokit as never)
  return {
    calls,
    to: (route) => calls.filter((call) => call.route === route).map((call) => call.params),
  }
}
