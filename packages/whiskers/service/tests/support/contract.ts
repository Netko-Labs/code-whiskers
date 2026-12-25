import { getPullRequestContract } from '../../src/queries'
import { REF } from './pull-request'

/** What a coding agent is told of the pull request. */
export const contract = () => getPullRequestContract(REF.owner, REF.repo, REF.prNumber)
export const verdict = async () => (await contract())?.verdict
/** The titles of what blocks it. */
export const blockers = async () => (await contract())?.blockers.map(({ title }) => title)
