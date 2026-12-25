import { IconHash } from '@tabler/icons-react'
import type { WhiskersIssue, WhiskersPullRequest } from '@/integrations/whiskers'
import { formatAgo } from '@/shared/format-date'
import { pullRequestUrl, slugOf } from '@/shared/github-url'
import { lowerFirst } from '@/shared/letter-case'
import { matchOf } from '@/shared/text-match'
import { listedFacts, pullTitle } from '../../../code-review/shared/review-model'
import { listSentence } from '../../../shared/console-data'
import { OUTAGE_WORDS, type Outage } from '../../../shared/outage'
import { issueRing, loopRing } from '../../../shared/ring-state'
import type { PaletteCommand } from '../types'

const issueTarget = (issueId: string) => ({ to: '/console/issues/$issueId', params: { issueId } })

/**
 * `cmdk` keeps the words a row came with until its id changes. One that only `asked` explains is a
 * row of its own for each search, or it would be hidden by the next.
 */
const rowIdOf = (id: string, shown: string[], asked: string) =>
  matchOf(asked, shown) > 0 ? id : `${id} ${asked}`

/** `asked` is what the server found it by, which its title need not hold. */
export function issueCommand(
  issue: WhiskersIssue,
  project: string | undefined,
  asked: string,
): PaletteCommand {
  const hint = [project, formatAgo(issue.lastSeen)].filter(Boolean).join(' · ')
  return {
    id: rowIdOf(`issue:${issue.id}`, [issue.title, hint], asked),
    group: 'Issues',
    label: issue.title,
    ring: issueRing(issue),
    hint,
    keywords: [asked],
    target: issueTarget(issue.id),
  }
}

export function issueIdCommand(issueId: string): PaletteCommand {
  return {
    id: `issue-id:${issueId}`,
    group: 'Issues',
    label: `Open issue ${issueId}`,
    icon: IconHash,
    target: issueTarget(issueId),
  }
}

/** One that Whiskers has not read yet has no page here, so it opens on GitHub. */
export function pullRequestCommand(pull: WhiskersPullRequest, asked: string): PaletteCommand {
  const slug = slugOf(pull)
  const facts = listedFacts(pull)
  const label = pullTitle(pull.title, pull.number)
  const hint = `${slug}#${pull.number}`
  return {
    id: rowIdOf(`pull:${pull.id}`, [label, hint], asked),
    group: 'Pull requests',
    label,
    ring: loopRing(facts),
    hint,
    keywords: [asked],
    target: facts.review
      ? { to: '/console/reviews/$reviewId', params: { reviewId: facts.review.id } }
      : { href: pullRequestUrl(slug, pull.number) },
  }
}

/** Nothing found means nothing there only where the search was answered. */
export function searchTrouble(failed: string[], outage: Outage | null): string | null {
  if (failed.length === 0) return null
  const { who } = OUTAGE_WORDS[outage ?? 'away']
  const reason = outage && outage !== 'away' ? who : lowerFirst(who)
  return `${listSentence(failed, 'were not searched')}: ${reason}.`
}
