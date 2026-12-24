import { describe, expect, test } from 'bun:test'
import type { Octokit } from 'octokit'
import { readAccess } from '../src/github-access/read-access'
import type { Installation } from '../src/github-access/types'
import { isSettled } from '../src/github-access/utils'

const NETKO = { id: 1, account: { login: 'netko', type: 'Organization', name: 'Netko' } }
const JUAN = { id: 2, account: { login: 'Juan', type: 'User' } }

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
      request: async (route: string, target: { repo: string }) => {
        if (route.endsWith('/permission')) {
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
      'stranger',
      github([NETKO], {
        repositories: { 1: [PUBLIC, PRIVATE] },
        permission: { 'repo-10': 'read', 'repo-11': 'none' },
      }),
    )
    expect(access).toEqual({
      organizations: [],
      repositories: [],
      listedInstallationIds: [],
      unreadInstallationIds: [],
    })
  })

  test('a collaborator on that same public repository belongs', async () => {
    const access = await readAccess(
      'ana',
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
      'juan',
      github([NETKO], {
        repositories: { 1: [PUBLIC, PRIVATE] },
        permission: { 'repo-10': 'write', 'repo-11': 'read' },
      }),
    )
    expect(access.repositories.map((r) => r.id)).toEqual([10, 11])
    expect(access.listedInstallationIds).toEqual([1])
    expect(isSettled(access)).toBe(true)
  })

  test('a failed permission lookup neither lists the installation whole nor hides it', async () => {
    const access = await readAccess(
      'juan',
      github([NETKO], {
        repositories: { 1: [PUBLIC, PRIVATE] },
        permission: { 'repo-10': 'admin', 'repo-11': status(502) },
      }),
    )
    expect(access.organizations).toHaveLength(1)
    expect(access.repositories.map((r) => r.id)).toEqual([10])
    expect(access.listedInstallationIds).toEqual([])
    expect(isSettled(access)).toBe(false)
  })

  test('when every lookup fails the installation is unread, not refused', async () => {
    const access = await readAccess(
      'juan',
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
      'juan',
      github([NETKO, { ...JUAN, suspended_at: '2026-12-01T00:00:00Z' }], {
        repositories: { 1: status(500) },
      }),
    )
    expect(access.unreadInstallationIds).toEqual([1, 2])
    expect(isSettled(access)).toBe(false)
  })

  test('a personal installation is its owner’s alone, repositories or not', async () => {
    const mine = await readAccess('juan', github([JUAN], {}))
    expect(mine.organizations.map((o) => [o.login, o.accountType])).toEqual([['Juan', 'User']])
    const theirs = await readAccess('ana', github([JUAN], {}))
    expect(theirs.organizations).toEqual([])
    expect(theirs.unreadInstallationIds).toEqual([])
  })
})
