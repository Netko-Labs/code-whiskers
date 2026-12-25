import { githubAsApp, type InstallationSource } from '../github-access'
import { isApproved } from '../installations'
import type { Account, Home } from './types'
import { homesOf, isHomeOf } from './utils'

/** The accounts that have the App and were let in by a member. No other is asked for anything. */
export async function homesLetIn(source: InstallationSource): Promise<Home[]> {
  const homes: Home[] = []
  for (const home of homesOf(await source.installations())) {
    if (await isApproved(home.installationId)) homes.push(home)
  }
  return homes
}

/** Of any account where no App can tell: a personal token reads what it reads. */
export async function isLetIn(account: Account): Promise<boolean> {
  const source = githubAsApp()
  if (!source) return true
  const home = homesOf(await source.installations()).find((one) => isHomeOf(one, account))
  return home !== undefined && (await isApproved(home.installationId))
}
