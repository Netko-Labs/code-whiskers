import { createLogger } from '@code-whiskers/logger'
import type { GithubRepository } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { forgetAccess } from '../github-access'
import { followRepositories } from '../mutations'
import { announce } from '../realtime'
import { lockReviewState } from '../shared/review-state'
import { keepLink } from './keep'
import { getReviewed } from './links'
import { tellStudio } from './studio'
import type { Found, Home, NamedAccount, Names, ProjectLink } from './types'
import { findAll, isHomeOf, isOutdated, nameOf, slugOf } from './utils'

const logger = createLogger('whiskers-renames')

/** Each with every name in it: two of its repositories may have swapped theirs. */
function toAccounts(
  owners: GithubRepository['owner'][],
  { byId }: Names,
  moved: Found[],
): NamedAccount[] {
  const accounts = new Map<number, NamedAccount>(
    owners.map((owner) => [owner.id, { ...owner, repositories: [] }]),
  )
  const former = new Map(moved.map(({ known, today }) => [today.id, known.slug]))
  for (const { id, name, owner } of byId.values()) {
    accounts.get(owner.id)?.repositories.push({ id, name, was: former.get(id) })
  }
  return [...accounts.values()]
}

/**
 * Whatever is here under a name from before takes the one of today: the reviews, and the links with
 * their releases. A link goes last and only once studio knows, so what is cut short or not heard
 * there is found again by the next look; every step may be done twice. Studio is told of the
 * accounts that were asked in any case: a webhook may have brought the reviews their names before.
 * False when it did not hear.
 */
export async function follow(
  links: ProjectLink[],
  names: Names,
  asked: Home[],
  letIn: Home[],
): Promise<boolean> {
  const found = findAll(links, names)
  const linked = found.filter(isOutdated)
  const reviewed = findAll(await getReviewed(), names).filter(isOutdated)
  for (const one of found) if (one.known.ownerId === null && !isOutdated(one)) await keepLink(one)

  // The later one counts below: decisions are kept under the name that the reviews have.
  const moved = [...linked, ...reviewed]
  const owners = asked.map(({ accountId, login }) => ({ id: accountId, login }))
  const accounts = toAccounts([...owners, ...moved.map(({ today }) => today.owner)], names, moved)
  if (accounts.length === 0) return true
  // A sync of studio's must not be answered with the names from before.
  forgetAccess()
  if (!(await tellStudio(accounts, linked))) return false
  if (moved.length === 0) return true

  const moves = moved.map(({ known, today }) => ({
    id: today.id,
    from: nameOf(known.slug),
    to: { owner: today.owner.login, repo: today.name },
    installationId: letIn.find((home) => isHomeOf(home, today.owner.id))?.installationId ?? null,
  }))
  await db.transaction(async (tx) => {
    await lockReviewState(tx)
    await followRepositories(tx, moves)
  })
  for (const one of linked) await keepLink(one)
  for (const topic of ['reviews', 'issues', 'logs', 'traces'] as const) announce(topic)
  for (const { known, today } of linked) {
    logger.info(
      { projectId: known.projectId, was: known.slug, is: slugOf(today) },
      'a project went with its repository',
    )
  }
  return true
}
