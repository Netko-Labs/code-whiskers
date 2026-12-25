import { createLogger } from '@code-whiskers/logger'
import type { Octokit } from 'octokit'
import { githubAsApp, type InstallationSource } from '../github-access'
import { inTime, isTransient } from '../review'
import { mapWithConcurrency } from '../shared/llm'
import { createTurns } from '../shared/turns'
import { askByName, askForAll } from './ask'
import { ACCOUNT_ANSWER_MS, ACCOUNTS_AT_ONCE } from './constants'
import { follow } from './follow'
import { homesLetIn } from './homes'
import { getLinks, withReviewedId } from './links'
import { isLost, noteFound, noteLost } from './lost'
import type { Account, Home, Names, ProjectLink } from './types'
import { homeOf, isHomeOf, isStaying, noNames, noteName, todayOf } from './utils'

const logger = createLogger('whiskers-renames')
const inTurn = createTurns()

/**
 * What `question` gets out of one account; the others count whatever comes of it. Null where GitHub
 * refuses, which asking again soon does not change, and undefined while it is silent.
 */
async function askAt<T>(
  source: InstallationSource,
  home: Home,
  question: (octokit: Octokit) => Promise<T>,
): Promise<T | null | undefined> {
  try {
    return await inTime(source.octokitFor(home.installationId).then(question), ACCOUNT_ANSWER_MS)
  } catch (error) {
    logger.warn({ account: home.login, err: error }, 'GitHub does not say what is called how')
    return isTransient(error) ? undefined : null
  }
}

/**
 * Asks by name for links that their account does not list: given to another one, renamed before
 * their ids were kept, or not the App's to read. From any name GitHub leads to the one of now. What
 * it does not find either is lost. Accounts that were silent a moment ago are not asked, and it is
 * false when there are any.
 */
async function seek(
  source: InstallationSource,
  { homes, silent }: { homes: Home[]; silent: Home[] },
  links: ProjectLink[],
  names: Names,
): Promise<boolean> {
  let left = links.filter((link) => !todayOf(link, names) && !isLost(link))
  let isSilent = silent.length > 0
  for (const home of homes) {
    if (left.length === 0) break
    if (silent.includes(home)) continue
    const slugs = [...new Set(left.map(({ slug }) => slug))]
    const answers = await askAt(source, home, (one) => askByName(one, slugs))
    isSilent ||= answers === undefined
    for (const link of left) {
      const today = answers?.get(link.slug)
      if (today && !isStaying({ known: link, today }, homes)) noteName(names, today, link.slug)
    }
    left = left.filter((link) => !todayOf(link, names))
  }
  if (!isSilent) for (const link of left) noteLost(link)
  return !isSilent
}

/**
 * Asks GitHub what the repositories of this account are called, or of all that a member let in, and
 * has everything here and in studio follow. False when one of the two was silent, and null when
 * GitHub refused an account, which asking again soon does not change.
 */
export async function lookAtNames(
  source: InstallationSource,
  account?: Account,
): Promise<boolean | null> {
  const letIn = await inTime(homesLetIn(source), ACCOUNT_ANSWER_MS)
  const homes = letIn.filter((home) => account === undefined || isHomeOf(home, account))
  const lists = await mapWithConcurrency(
    homes,
    (home) => askAt(source, home, askForAll),
    ACCOUNTS_AT_ONCE,
  )
  const names = noNames()
  for (const today of lists.flatMap((listed) => listed ?? [])) noteName(names, today)
  const heard = homes.filter((_, at) => lists[at])
  const unread = homes.filter((_, at) => !lists[at])
  const silent = homes.filter((_, at) => lists[at] === undefined)

  const links = await Promise.all((await getLinks()).map(withReviewedId))
  for (const link of links) if (todayOf(link, names)) noteFound(link)
  const isAskedFor = (link: ProjectLink) =>
    !homeOf(link, unread) && (account === undefined || homeOf(link, homes) !== undefined)
  const isAnswered = await seek(source, { homes: letIn, silent }, links.filter(isAskedFor), names)
  if (!(await follow(links, names, heard, letIn)) || !isAnswered) return false
  return heard.length === homes.length || null
}

/** One look at a time: two would tell studio the same and move the same rows. */
export const followNames = (account?: Account): Promise<boolean | null> =>
  inTurn('names', async () => {
    const source = githubAsApp()
    return !source || (await lookAtNames(source, account))
  })
