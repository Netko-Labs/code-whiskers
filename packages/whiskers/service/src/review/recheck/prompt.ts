import { fenced } from '../../shared/llm'
import { MAX_NAMED_FILES } from './constants'
import type { AskedBlocker, ChangeSince, RecheckQuestion } from './types'
import { claimText, quoted, remarksUnder } from './utils'

const AGENT_CLAIMS = {
  fixed: 'says that it is fixed',
  disagree: 'says that the finding is wrong',
  question: 'asks about it',
}

const whereOf = (file: string, line: number | null) => (line === null ? file : `${file}:${line}`)

function blockerPart(blocker: AskedBlocker, at: number): string {
  const { thread, row, claim, round, raised } = blocker
  const agent = thread.agentReplies?.at(-1)
  return [
    `### Blocker ${at + 1}`,
    `${thread.severity ?? 'high'}, on ${whereOf(thread.path, thread.line)}${round ? `, raised in round ${round}` : ''}:`,
    fenced('blocker', claimText(claim)),
    ...raised.flatMap((finding) => [
      `The reviewer found it again in this round, on ${whereOf(finding.file, finding.line)}:`,
      fenced('found-again', quoted([finding.title, finding.body].filter(Boolean).join('\n'))),
    ]),
    row?.recheck === 'open' &&
      row.recheckReason &&
      `The check of the round before left it open:\n${fenced('last-check', quoted(row.recheckReason))}`,
    thread.isReopened && 'It was closed once, and somebody opened it again.',
    agent &&
      `The coding agent ${agent.agent} ${AGENT_CLAIMS[agent.kind]}:\n${fenced('agent-reply', quoted(agent.body))}`,
    ...remarksUnder(thread).map(
      ({ author, body }) => `${author} wrote:\n${fenced('comment', body)}`,
    ),
  ]
    .filter(Boolean)
    .join('\n')
}

function changePart({ since, text, others }: ChangeSince): string {
  const span = since
    ? `since ${since.slice(0, 7)} (the oldest commit these blockers were raised on that the head can be compared with)`
    : 'in the whole pull request (the head can be compared with no commit these blockers were raised on)'
  if (!text && others.length === 0) return `Nothing that is reviewed changed ${span}.`
  const more = others.length - MAX_NAMED_FILES
  const unshown = `${others.slice(0, MAX_NAMED_FILES).join(', ')}${more > 0 ? ` and ${more} more` : ''}`
  if (!text) return `What changed ${span} has no room to be shown: ${unshown}`
  return [
    `What changed ${span}:\n${fenced('change', text)}`,
    unshown && `Changed as well, without room to be shown: ${unshown}`,
  ]
    .filter(Boolean)
    .join('\n')
}

/** All open blockers of earlier rounds, and what tells whether they still hold, as one question. */
export function recheckPrompt({ asked, files, missing, change }: RecheckQuestion): string {
  return [
    `Blockers of earlier rounds: ${asked.length}. Rule on every one of them.`,
    ...asked.map(blockerPart),
    ...files.map(
      ({ path, text }) => `${path} at the pull request's head:\n${fenced('code-at-head', text)}`,
    ),
    missing.length > 0 && `Named above, but not in the repository now: ${missing.join(', ')}`,
    changePart(change),
  ]
    .filter(Boolean)
    .join('\n\n')
}
