import { isBotLogin } from '../../shared/bot'
import type { PrConversation } from '../github'
import { BLOCKING_STATES } from './constants'
import { condense } from './utils'

/** What people said on the pull request outside the bot's own threads, the newest first. */
export function peopleSaid(conversation: PrConversation, botHandle: string): string[] {
  const isPerson = ({ author }: { author: string }) => !isBotLogin(author, botHandle)
  const verdicts = conversation.verdicts.filter(isPerson).flatMap(({ author, at, body, state }) => {
    const said = condense(body)
    const isBlocking = BLOCKING_STATES.has(state)
    if (!said && !isBlocking) return []
    const label = isBlocking ? ' (requested changes)' : ''
    return [{ at, line: `- ${author}${label}: ${said || 'no comment'}` }]
  })
  const inline = conversation.inline
    .filter((comment) => isPerson(comment) && !comment.isReply)
    .map(({ author, at, path, line, body }) => ({
      at,
      said: condense(body),
      where: `${author} on ${line ? `${path}:${line}` : path}`,
    }))
  const discussion = conversation.discussion
    .filter(isPerson)
    .map(({ author, at, body }) => ({ at, said: condense(body), where: author }))
  const comments = [...inline, ...discussion].flatMap(({ at, said, where }) =>
    said ? [{ at, line: `- ${where}: ${said}` }] : [],
  )
  return [...verdicts, ...comments]
    .sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))
    .map(({ line }) => line)
}
