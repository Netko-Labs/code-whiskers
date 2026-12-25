import type { GithubRepository } from '@code-whiskers/whiskers-domain'
import type { Installation } from '../github-access'
import type { RepositoryName } from '../shared/review-state'
import type { Account, Found, Home, KnownName, Names } from './types'

export const slugOf = ({ owner, name }: GithubRepository): string => `${owner.login}/${name}`

export function nameOf(slug: string): RepositoryName {
  const [owner = '', repo = ''] = slug.split('/')
  return { owner, repo }
}

const isSameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** A suspended installation answers nothing. */
export const homesOf = (installations: Installation[]): Home[] =>
  installations.flatMap(({ id, account, suspended_at: suspendedAt }) =>
    account && 'login' in account && !suspendedAt
      ? [{ installationId: id, accountId: account.id, login: account.login }]
      : [],
  )

export const isHomeOf = ({ accountId, login }: Home, account: Account): boolean =>
  typeof account === 'number' ? accountId === account : isSameName(login, account)

/** Where a repository lives: with the account it is known to have, or else with the one it names. */
export const homeOf = ({ ownerId, slug }: KnownName, homes: Home[]): Home | undefined =>
  homes.find((home) => isHomeOf(home, ownerId ?? nameOf(slug).owner))

export const noNames = (): Names => ({ byId: new Map(), byName: new Map() })

export function noteName({ byId, byName }: Names, today: GithubRepository, askedAs?: string): void {
  byId.set(today.id, today)
  byName.set((askedAs ?? slugOf(today)).toLowerCase(), today)
}

/** By its name only while no id is known: another repository may have the name by now. */
export const todayOf = ({ id, slug }: KnownName, names: Names): GithubRepository | undefined =>
  id === null ? names.byName.get(slug.toLowerCase()) : names.byId.get(id)

export const findAll = <T extends KnownName>(all: T[], names: Names): Found<T>[] =>
  all.flatMap((known) => {
    const today = todayOf(known, names)
    return today ? [{ known, today }] : []
  })

/** It has another account now, not a new login. Before ids were kept only the login can tell. */
export const isGivenAway = ({ known, today }: Found): boolean =>
  known.ownerId === null
    ? !isSameName(nameOf(known.slug).owner, today.owner.login)
    : known.ownerId !== today.owner.id

/** Everything of a repository given to an account nobody let in keeps its name until that one is. */
export const isStaying = (found: Found, homes: Home[]): boolean =>
  isGivenAway(found) && !homes.some((home) => isHomeOf(home, found.today.owner.id))

export const isOutdated = (found: Found): boolean =>
  found.known.slug !== slugOf(found.today) || isGivenAway(found)

/** Its account goes by another login now, whichever repository that was heard of. */
export const isOfRenamed = ({ ownerId, slug }: KnownName, { owner }: GithubRepository): boolean =>
  ownerId === owner.id && !isSameName(nameOf(slug).owner, owner.login)

/** The name is another repository's now, so this one has a new one or is gone. */
export const isTakenBy = (known: KnownName, heard: GithubRepository): boolean =>
  known.id !== null && known.id !== heard.id && isSameName(known.slug, slugOf(heard))
