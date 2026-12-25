import type { Octokit } from 'octokit'
import type { Installation, InstallationSource } from '../../src/github-access'
import { httpError } from './github'

interface Repository {
  id: number
  accountId: number
  name: string
  isPrivate: boolean
}

interface Account {
  id: number
  login: string
  installationId: number | null
  /** What GitHub answers for it instead of its repositories. */
  failure: number | null
}

const PER_PAGE = 100

/**
 * A GitHub of several accounts, each with the App on it. It leads from every name a repository ever
 * had to the one of now, until another repository takes that name.
 */
export function accountsOnGithub() {
  const accounts = new Map<number, Account>()
  const repositories = new Map<number, Repository>()
  const former = new Map<string, number>()
  const github = {
    requests: [] as string[],
    isAway: false,
    isKeyWrong: false,
    /** The App has a lot to write. Octokit holds back every GraphQL question until it has. */
    isWriting: false,
    /** When a page of what an account has comes, or why it does not. */
    pageOf: async (_login: string, _page: number): Promise<void> => {},
  }

  const accountOf = (id: number): Account => {
    const account = accounts.get(id)
    if (!account) throw new Error(`no account ${id}`)
    return account
  }
  const slugOf = ({ accountId, name }: Repository) => `${accountOf(accountId).login}/${name}`
  const keyOf = (repository: Repository) => slugOf(repository).toLowerCase()
  const shownOf = ({ id, accountId, name }: Repository) => ({
    id,
    name,
    owner: { id: accountId, login: accountOf(accountId).login },
  })
  const heldBy = (accountId: number) =>
    [...repositories.values()].filter((one) => one.accountId === accountId)

  /** `change` gives repositories other names, and the ones from before lead on. */
  function renaming(which: Repository[], change: () => void) {
    for (const one of which) former.set(keyOf(one), one.id)
    change()
  }

  function ask(route: string): void {
    github.requests.push(route)
    if (github.isAway) throw httpError(502)
    if (github.isKeyWrong) throw httpError(401)
  }

  function named(slug: string, reader: Account) {
    const key = slug.toLowerCase()
    const found =
      [...repositories.values()].find((one) => keyOf(one) === key) ??
      repositories.get(former.get(key) ?? 0)
    return found && (!found.isPrivate || found.accountId === reader.id) ? shownOf(found) : null
  }

  const octokitOf = (reader: Account) => ({
    paginate: {
      async *iterator() {
        const held = heldBy(reader.id)
        for (let from = 0; from === 0 || from < held.length; from += PER_PAGE) {
          ask(`GET /installation/repositories ${reader.login}`)
          if (reader.failure) throw httpError(reader.failure)
          await github.pageOf(reader.login, from / PER_PAGE + 1)
          yield { data: held.slice(from, from + PER_PAGE).map(shownOf) }
        }
      },
    },
    async request(_: string, { owner, repo }: Record<string, string>) {
      ask(`GET /repos/${owner}/${repo} ${reader.login}`)
      if (reader.failure) throw httpError(reader.failure)
      const data = named(`${owner}/${repo}`, reader)
      if (!data) throw httpError(404)
      return { data }
    },
    async graphql(_: string, variables: Record<string, string>) {
      if (github.isWriting) throw new Error('no answer from GitHub in time')
      ask(`names ${reader.login}`)
      if (reader.failure) throw httpError(reader.failure)
      const count = Object.keys(variables).length / 2
      const answers = Array.from({ length: count }, (_, at) =>
        named(`${variables[`owner${at}`]}/${variables[`name${at}`]}`, reader),
      )
      const data = Object.fromEntries(answers.map((one, at) => [`r${at}`, one]))
      const errors = answers.flatMap((one, at) =>
        one ? [] : { type: 'NOT_FOUND', path: [`r${at}`] },
      )
      if (errors.length > 0) throw Object.assign(new Error('partly'), { data, errors })
      return data
    },
  })

  const source: InstallationSource = {
    installations: async () => {
      ask('GET /app/installations')
      return [...accounts.values()].flatMap(({ id, login, installationId }) =>
        installationId ? { id: installationId, account: { id, login } } : [],
      ) as unknown as Installation[]
    },
    octokitFor: async (installationId) => {
      const reader = [...accounts.values()].find((one) => one.installationId === installationId)
      if (!reader) throw httpError(404)
      ask(`token ${reader.login}`)
      return octokitOf(reader) as unknown as Octokit
    },
  }

  return Object.assign(github, {
    source,
    addAccount(id: number, login: string, { hasApp = true }: { hasApp?: boolean } = {}) {
      accounts.set(id, { id, login, installationId: hasApp ? id * 10 : null, failure: null })
    },
    letIn: (id: number) => Object.assign(accountOf(id), { installationId: id * 10 }),
    silence: (id: number, isSilent = true) =>
      Object.assign(accountOf(id), { failure: isSilent ? 500 : null }),
    /** As behind an IP allow list that the App is not on. */
    refuse: (id: number) => Object.assign(accountOf(id), { failure: 403 }),
    create(id: number, accountId: number, name: string, isPrivate = true) {
      repositories.set(id, { id, accountId, name, isPrivate })
    },
    delete: (id: number) => void repositories.delete(id),
    rename(names: Record<number, string>) {
      const which = Object.keys(names).flatMap((id) => repositories.get(Number(id)) ?? [])
      renaming(which, () => {
        for (const one of which) one.name = names[one.id] ?? one.name
      })
    },
    renameAccount(id: number, login: string) {
      renaming(heldBy(id), () => {
        accountOf(id).login = login
      })
    },
    give(id: number, accountId: number) {
      const which = [...repositories.values()].filter((one) => one.id === id)
      renaming(which, () => {
        for (const one of which) one.accountId = accountId
      })
    },
  })
}

export type GithubAccounts = ReturnType<typeof accountsOnGithub>
