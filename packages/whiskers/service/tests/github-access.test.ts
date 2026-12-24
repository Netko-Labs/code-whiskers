import { describe, expect, test } from 'bun:test'
import type { Octokit } from 'octokit'
import {
  ACCESS_CACHE_MS,
  ACCESS_FRESH_MS,
  ACCESS_INSTALLING_MS,
  ACCESS_RETRY_MS,
} from '../src/github-access/constants'
import { readAccess } from '../src/github-access/read-access'
import { recallAccess, rememberAccess } from '../src/github-access/recent'
import type { AccessSnapshot, Installation } from '../src/github-access/types'
import { maxAgeOf } from '../src/github-access/utils'
import { trackInstallation } from '../src/installations'

const NETKO = { id: 1, account: { id: 900, login: 'netko', type: 'Organization', name: 'Netko' } }
const JUAN = { id: 2, account: { id: 101, login: 'juan', type: 'User' } }
const LOGINS: Record<number, string> = { 101: 'juan', 102: 'ana', 666: 'stranger' }

const repo = (id: number, isPrivate: boolean) => ({
  id,
  name: `repo-${id}`,
  owner: { login: 'netko' },
  private: isPrivate,
})
const PUBLIC = repo(10, false)
const PRIVATE = repo(11, true)

const status = (code: number) => Object.assign(new Error(`${code}`), { status: code })

interface GithubAnswers {
  repositories?: Record<number, ReturnType<typeof repo>[] | Error>
  /** By repository name; GitHub's own default for a public repository is `read`. */
  permission?: Record<string, string | Error>
  collaborators?: string[]
  /** Whom GitHub was asked about, one entry per repository. */
  asked?: string[]
}

const github = (installations: object[], answers: GithubAnswers) => ({
  installations: async () => installations as Installation[],
  octokitFor: async (installationId: number) =>
    ({
      paginate: async () => {
        const repos = answers.repositories?.[installationId] ?? []
        if (repos instanceof Error) throw repos
        return repos
      },
      request: async (
        route: string,
        target: { repo: string; username: string; [accountId: string]: string | number },
      ) => {
        if (route === 'GET /user/{account_id}') {
          const login = LOGINS[Number(target.account_id)]
          if (!login) throw status(404)
          return { data: { login } }
        }
        if (route.endsWith('/permission')) {
          answers.asked?.push(target.username)
          const permission = answers.permission?.[target.repo] ?? 'none'
          if (permission instanceof Error) throw permission
          return { data: { permission } }
        }
        if (!answers.collaborators?.includes(target.repo)) throw status(404)
        return { status: 204 }
      },
    }) as unknown as Octokit,
})

describe('readAccess', () => {
  test('a stranger reads a public repository on GitHub and still gets nothing here', async () => {
    const access = await readAccess(
      666,
      github([NETKO], {
        repositories: { 1: [PUBLIC, PRIVATE] },
        permission: { 'repo-10': 'read', 'repo-11': 'none' },
      }),
    )
    expect(access).toEqual({
      organizations: [],
      repositories: [],
      installed: [],
      unreadInstallationIds: [],
      isComplete: true,
    })
  })

  test('a collaborator on that same public repository belongs', async () => {
    const access = await readAccess(
      102,
      github([NETKO], {
        repositories: { 1: [PUBLIC] },
        permission: { 'repo-10': 'read' },
        collaborators: ['repo-10'],
      }),
    )
    expect(access.organizations.map((o) => o.login)).toEqual(['netko'])
    expect(access.repositories.map((r) => r.id)).toEqual([10])
  })

  test('push access or a readable private repository needs no second question', async () => {
    const access = await readAccess(
      101,
      github([NETKO], {
        repositories: { 1: [PUBLIC, PRIVATE] },
        permission: { 'repo-10': 'write', 'repo-11': 'read' },
      }),
    )
    expect(access.repositories.map((r) => r.id)).toEqual([10, 11])
    expect(access.isComplete).toBe(true)
  })

  test('a failed permission lookup leaves the answer incomplete, and names what is installed', async () => {
    const access = await readAccess(
      101,
      github([NETKO], {
        repositories: { 1: [PUBLIC, PRIVATE] },
        permission: { 'repo-10': 'admin', 'repo-11': status(502) },
      }),
    )
    expect(access.organizations).toHaveLength(1)
    expect(access.repositories.map((r) => r.id)).toEqual([10])
    expect(access.installed).toEqual([{ installationId: 1, repositoryIds: [10, 11] }])
    expect(access.isComplete).toBe(false)
  })

  test('when every lookup fails the installation is unread, not refused', async () => {
    const access = await readAccess(
      101,
      github([NETKO], {
        repositories: { 1: [PRIVATE] },
        permission: { 'repo-11': status(429) },
      }),
    )
    expect(access.organizations).toEqual([])
    expect(access.unreadInstallationIds).toEqual([1])
  })

  test('a failed listing and a suspended installation are unread', async () => {
    const access = await readAccess(
      101,
      github([NETKO, { ...JUAN, suspended_at: '2026-12-01T00:00:00Z' }], {
        repositories: { 1: status(500) },
      }),
    )
    expect(access.unreadInstallationIds).toEqual([1, 2])
    expect(access.isComplete).toBe(false)
  })

  test('a personal installation is its owner’s alone, repositories or not', async () => {
    const mine = await readAccess(101, github([JUAN], {}))
    expect(mine.organizations.map((o) => [o.login, o.accountType])).toEqual([['juan', 'User']])
    const theirs = await readAccess(102, github([JUAN], {}))
    expect(theirs.organizations).toEqual([])
    expect(theirs.unreadInstallationIds).toEqual([])
  })

  test('whoever takes over a released login does not take its access', async () => {
    const taken = { id: 2, account: { ...JUAN.account, id: 555 } }
    const access = await readAccess(101, github([taken], {}))
    expect(access.organizations).toEqual([])
  })

  test('asks about the login the account goes by today, and a deleted account has none', async () => {
    const answers: GithubAnswers = {
      repositories: { 1: [PRIVATE] },
      permission: { 'repo-11': 'write' },
      asked: [],
    }
    expect((await readAccess(102, github([NETKO], answers))).organizations).toHaveLength(1)
    expect(answers.asked).toEqual(['ana'])
    const gone = await readAccess(404, github([NETKO], answers))
    expect([gone.organizations, gone.unreadInstallationIds]).toEqual([[], []])
    expect(answers.asked).toEqual(['ana'])
  })
})

describe('maxAgeOf', () => {
  const answer = (organizations: object[], isComplete = true, installationsAsked = 1) => ({
    value: { organizations, isComplete } as AccessSnapshot,
    installationsAsked,
  })

  test('a person who has access can ask again; a stranger cannot spend the rate limit', () => {
    expect(maxAgeOf(answer([{}]), false)).toBe(ACCESS_CACHE_MS)
    expect(maxAgeOf(answer([{}]), true)).toBe(ACCESS_FRESH_MS)
    expect(maxAgeOf(answer([]), true)).toBe(ACCESS_RETRY_MS)
    expect(maxAgeOf(answer([{}], false), false)).toBe(ACCESS_RETRY_MS)
  })

  test('someone who has just installed the App sees it on their next sync', () => {
    expect(maxAgeOf(answer([], true, 0), true)).toBe(ACCESS_INSTALLING_MS)
    expect(maxAgeOf(answer([], true, 0), false)).toBe(ACCESS_FRESH_MS)
  })
})

test('what GitHub said before the App was installed or removed somewhere is not repeated', async () => {
  rememberAccess(101, { value: await readAccess(101, github([JUAN], {})), installationsAsked: 1 })
  expect(recallAccess(101, false)?.organizations).toHaveLength(1)
  await trackInstallation({ action: 'deleted' })
  expect(recallAccess(101, false)).toBeNull()
})
