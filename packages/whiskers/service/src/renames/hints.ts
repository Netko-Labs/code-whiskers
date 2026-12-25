import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import {
  type GithubRepository,
  GithubRepositorySchema,
  type InstallationWebhook,
} from '@code-whiskers/whiskers-domain'
import { isTransient } from '../review'
import { HINT_PAUSE_MS, LONGEST_PAUSE_MS } from './constants'
import { getLinks, getReviewed } from './links'
import { followNames } from './look'
import { isLost } from './lost'
import { untilStudioTakesNames } from './studio'
import type { Account, KnownName, ProjectLink } from './types'
import { isOfRenamed, isOutdated, isTakenBy } from './utils'

const logger = createLogger('whiskers-renames')
/** By account; every one that a member let in goes without a key. */
const lookedAt = new Map<Account | undefined, number>()
/** Looks in a row that brought no answer. */
const inVain = new Map<Account | undefined, number>()
const waiting = new Map<Account | undefined, Timer>()
/** By repository: the last a webhook said of it that no look has been compared with. */
const said = new Map<number, GithubRepository>()

function heardIn(account?: Account): GithubRepository[] {
  const heard = [...said.values()].filter(({ owner }) => !account || owner.id === account)
  for (const { id } of heard) said.delete(id)
  return heard
}

async function lookNow(account?: Account): Promise<void> {
  await untilStudioTakesNames()
  waiting.delete(account)
  lookedAt.set(account, Date.now())
  const heard = heardIn(account)
  const failures = inVain.get(account) ?? 0
  const isDone = await followNames(account).catch((error: unknown) => {
    logger.warn({ account, err: error }, 'names not looked at')
    // An outage is one problem, however many looks it lasts.
    if (failures === 0) reportError(error, { tags: { task: 'names' } })
    return isTransient(error) ? false : null
  })
  inVain.set(account, isDone ? 0 : failures + 1)
  // One of the two apps may know the new name already, and they disagree until both do. GitHub's
  // lists can also be seconds behind its webhooks.
  if (isDone === false || (isDone && (await newsIn(heard)).length > 0)) lookSoonAt(account)
}

const pauseOf = (account?: Account) =>
  Math.min(HINT_PAUSE_MS * 2 ** Math.max((inVain.get(account) ?? 0) - 1, 0), LONGEST_PAUSE_MS)

/**
 * Something in this account, or in any, may have a new name. It is looked at right away, or when
 * the last look is half a minute old, once for all that is said until then.
 */
export function lookSoonAt(account?: Account): void {
  if (waiting.has(account)) return
  const from = (lookedAt.get(account) ?? 0) + pauseOf(account)
  const timer = setTimeout(() => void lookNow(account), Math.max(from - Date.now(), 0))
  waiting.set(account, timer)
}

/** No look waits, and nothing is known of earlier ones, as when the process starts. */
export function forgetHints(): void {
  for (const timer of waiting.values()) clearTimeout(timer)
  for (const memory of [lookedAt, inVain, waiting, said]) memory.clear()
}

/** The one an event is about, or those the App was just let into. */
function repositoriesIn(webhook: InstallationWebhook): GithubRepository[] {
  const { installation, repository, repositories_added: added } = webhook
  const owner = installation?.account
  return [repository, ...(added ?? []).map((one) => ({ ...one, owner }))].flatMap(
    (one) => GithubRepositorySchema.safeParse(one).data ?? [],
  )
}

/** The repository, or what we link to under its name or its account's, is called otherwise here. */
const isNews = (heard: GithubRepository, links: ProjectLink[], reviewed: KnownName[]): boolean =>
  [...links, ...reviewed].some(
    (known) => known.id === heard.id && isOutdated({ known, today: heard }),
  ) ||
  // A lost one stays as it is until somebody hears of itself.
  links.some((link) => !isLost(link) && (isTakenBy(link, heard) || isOfRenamed(link, heard)))

async function newsIn(heard: GithubRepository[]): Promise<GithubRepository[]> {
  if (heard.length === 0) return []
  try {
    const [links, reviewed] = await Promise.all([
      getLinks(),
      getReviewed(heard.map(({ id }) => id)),
    ])
    return heard.filter((repository) => isNews(repository, links, reviewed))
  } catch (error) {
    logger.warn({ err: error }, 'a webhook’s names not compared: the hourly look will')
    return []
  }
}

/**
 * Any webhook may be the first to use a new name. It may also be late, with the one from before, so
 * it only says where to look.
 */
export async function hearNames(webhook: InstallationWebhook): Promise<void> {
  if (webhook.account) lookSoonAt(webhook.account.id)
  for (const repository of await newsIn(repositoriesIn(webhook))) {
    said.set(repository.id, repository)
    lookSoonAt(repository.owner.id)
  }
}
