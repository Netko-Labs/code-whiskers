import type { Finding } from '@code-whiskers/whiskers-domain'
import { MAX_REMARKS } from '../constants'
import { SEVERITY_RANK } from '../loop'
import { isAnswered, isOpenBlocker } from '../settle'
import type { PriorThread } from '../types'
import { AGENT_SAYS, MAX_ARGUMENT_CHARS, MAX_TITLE_CHARS, MAX_WORDS_CHARS } from './constants'
import { condense, condenseAll } from './utils'

/** A coding agent answered it, and nobody has looked at the code since. */
function isWaiting(thread: PriorThread): boolean {
  const said = thread.agentReplies?.at(-1)
  return said !== undefined && !said.isRefuted && !thread.isFixed && !isAnswered(thread)
}

function rankOf({ severity }: PriorThread): number {
  return severity === null ? 0 : SEVERITY_RANK[severity]
}

/** What a coding agent and people said under it. The last word alone may be a mere "thanks". */
function saidUnder({ agentReplies, remarks = [] }: PriorThread, limit: number) {
  const agent = agentReplies?.at(-1)
  const people = remarks.slice(-MAX_REMARKS)
  const bodies = [agent, ...people].map((said) => said?.body ?? '')
  const [argued, ...words] = condenseAll(bodies, limit)
  const wrote = people.flatMap(({ author }, at) =>
    words[at] ? [`${author} wrote: ${words[at]}`] : [],
  )
  return { agent, argued, wrote: wrote.join('; ') }
}

function fateOf(thread: PriorThread, limit = MAX_WORDS_CHARS): string {
  if (thread.isResolved) return 'resolved'
  if (thread.isDismissed) return 'dismissed in the console'
  const answer = thread.replies.at(-1)
  if (answer) return `${answer.author} answered: ${condense(answer.body, limit)}`
  if (thread.downvotedBy) return 'dismissed with 👎'
  if (thread.isFixed) return 'fixed by a later push'
  const { agent, argued, wrote } = saidUnder(thread, limit)
  if (agent) {
    const weight = agent.isRefuted
      ? 'checked against the code since: the finding stands'
      : 'not a human decision: re-check it against the code'
    const claim = `coding agent ${agent.agent} ${AGENT_SAYS[agent.kind]}: ${argued} (${weight})`
    return wrote ? `${claim}; ${wrote}` : claim
  }
  if (thread.isReopened) return wrote ? `opened again; ${wrote}` : 'opened again: it still holds'
  return wrote ? `no answer yet; ${wrote} (settles nothing)` : 'no answer yet'
}

/** What became of each inline comment already posted: the answer is the part that matters. */
function ledgerLine(thread: PriorThread, limit?: number): string {
  const where = thread.line ? `${thread.path}:${thread.line}` : thread.path
  return `- ${where} ${condense(thread.title, MAX_TITLE_CHARS)} — ${fateOf(thread, limit)}`
}

/**
 * The bot's own comments: `pressing` are open blockers and whatever a coding agent answered and
 * nobody has checked, those first and then the worst; `others` the rest. Newest first in both.
 */
export function threadLines(threads: PriorThread[]): { pressing: string[]; others: string[] } {
  const newestFirst = threads.toReversed()
  const isPressing = (thread: PriorThread) => isWaiting(thread) || isOpenBlocker(thread)
  return {
    pressing: newestFirst
      .filter(isPressing)
      .sort((a, b) => Number(isWaiting(b)) - Number(isWaiting(a)) || rankOf(b) - rankOf(a))
      .map((thread) => ledgerLine(thread, MAX_ARGUMENT_CHARS)),
    others: newestFirst.filter((thread) => !isPressing(thread)).map((thread) => ledgerLine(thread)),
  }
}

/** Findings of the last review, for when GitHub shows no thread of ours. */
export function findingLines(findings: Finding[]): string[] {
  return findings
    .toSorted((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity])
    .map((finding) => {
      const where = finding.line ? `${finding.file}:${finding.line}` : finding.file
      return `- ${where} [${finding.severity}] ${condense(finding.title, MAX_TITLE_CHARS)}`
    })
}
