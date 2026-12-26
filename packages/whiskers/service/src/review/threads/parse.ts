import { isBotLogin, isBotMention, isDecision, parseMention } from '../../shared/bot'
import { parseAgentReply } from '../agent-reply'
import type { GithubActor } from '../github'
import {
  BLOCKING_SEVERITIES,
  CONSOLE_MARKER,
  FIXED_MARKER,
  FIXED_REPLY,
  findingIdentityOf,
  findingSeverityOf,
  findingTitleOf,
  LEFT_OPEN_MARKER,
  RULING_MARKER,
  splitHidden,
} from '../render'
import type { PastRuling, RulingOutcome } from '../ruling'
import type { AgentReply, ConsoleClosing, PriorThread, ThreadReply } from '../types'
import type { ClosingWord, SeenThread, ThreadComment, ThreadNode, ThreadReader } from './types'

const isVouchedFor = (login: string | undefined, { botHandle, insiders }: ThreadReader) =>
  !!login && !isBotLogin(login, botHandle) && insiders.has(login.toLowerCase())

/**
 * An insider's word on the finding; asking the bot to fix, review or explain it is not one. A plain
 * reply is one on a suggestion alone: on a blocker it may as well promise the fix or ask what is
 * meant, and where somebody undid the bot's closing it says why.
 */
function isAnswer(
  { author, body }: ThreadComment,
  reader: ThreadReader,
  undone: ClosingWord | undefined,
  severity: PriorThread['severity'],
): boolean {
  if (!isVouchedFor(author?.login, reader)) return false
  const { botHandle } = reader
  if (isBotMention(body, botHandle)) return isDecision(parseMention(body, botHandle))
  if (severity && BLOCKING_SEVERITIES.has(severity)) return false
  return !undone || undone.said === 'restored'
}

function replyOf(comment: ThreadComment): ThreadReply {
  return { author: comment.author?.login ?? 'someone', body: comment.body }
}

function closingWordIn(body: string): ClosingWord['said'] | undefined {
  const { hidden } = splitHidden(body)
  if (hidden.includes(FIXED_MARKER)) return 'fixed'
  if (hidden.includes(LEFT_OPEN_MARKER)) return 'left_open'
  if (RULING_MARKER.exec(hidden)?.[1] === 'withdrawn') return 'withdrawn'
  return CONSOLE_MARKER.exec(hidden)?.[1] as ClosingWord['said'] | undefined
}

/** Why the bot last closed the thread, or that it opened it again. */
function closingWord(own: ThreadComment[]): ClosingWord | undefined {
  return own
    .flatMap(({ body, createdAt }) => {
      const said = closingWordIn(body)
      return said ? [{ said, at: createdAt }] : []
    })
    .at(-1)
}

const isWordless = (word: ClosingWord | undefined) => !word || word.said === 'restored'

/** Older versions left no mark: they said it before closing, which GitHub could still refuse. */
function isCalledFixed(own: ThreadComment[], word: ClosingWord | undefined): boolean {
  return word ? word.said === 'fixed' : own.some(({ body }) => FIXED_REPLY.test(body))
}

/** What the bot answered when a coding agent called the finding wrong, or fixed, oldest first. */
function rulingsAmong(own: ThreadComment[]): PastRuling[] {
  let isOnFix = false
  return own.flatMap(({ body }) => {
    const reply = parseAgentReply(body)
    if (reply && reply.kind !== 'question') isOnFix = reply.kind === 'fixed'
    const [, outcome, round] = RULING_MARKER.exec(splitHidden(body).hidden) ?? []
    return outcome ? [{ outcome: outcome as RulingOutcome, round: Number(round), isOnFix }] : []
  })
}

/**
 * What coding agents said, oldest first, each with what became of it since: the code was checked and
 * the finding stands, or nobody has looked yet. A check that came to nothing looked at nothing.
 */
function agentRepliesAmong(own: ThreadComment[]): AgentReply[] {
  return own.flatMap((comment, at) => {
    const reply = parseAgentReply(comment.body)
    if (!reply) return []
    if (reply.kind === 'question') return [reply]
    const since = own.slice(at + 1)
    const rulings = rulingsAmong(since)
    const outcome = rulings.findLast((ruling) => ruling.outcome !== 'failed')?.outcome
    const isWaiting = !outcome && !closingWord(since)
    return [{ ...reply, isRefuted: outcome === 'stands', isWaiting, hasHeard: rulings.length > 0 }]
  })
}

/** Who resolved a conversation, with a say or without; GitHub names nobody for a deleted account. */
export const closerOf = ({ isResolved, resolvedBy }: SeenThread): string | undefined =>
  isResolved ? (resolvedBy?.login ?? 'ghost') : undefined

export function isOwnFinding(node: ThreadNode, botHandle: string): boolean {
  const [root] = node.root.nodes
  return isBotLogin(root?.author?.login, botHandle) && findingTitleOf(root?.body ?? '') !== null
}

/** Everyone whose word might count on a thread, for one round of checking who they are. */
export function actorsOf(node: ThreadNode, botHandle: string): GithubActor[] {
  const [root] = node.root.nodes
  return [
    ...node.latest.nodes.map(({ author, authorAssociation }) => ({
      login: author?.login,
      association: authorAssociation,
      isBot: author?.kind === 'Bot',
    })),
    ...(root?.reactions.nodes ?? []).map(({ user }) => ({ login: user?.login })),
    ...(node.isResolved ? [{ login: node.resolvedBy?.login }] : []),
  ].filter((actor) => actor.login && !isBotLogin(actor.login, botHandle))
}

/**
 * The bot closes a thread for a 👎 the console recorded without a word, so there the 👎 is the word,
 * as is an `ignore` it never got to answer.
 */
function consoleClosingOf(
  word: ClosingWord | undefined,
  isClosedByBot: boolean,
  isIgnored: boolean,
): ConsoleClosing | undefined {
  const isDismissal = word?.said === 'dismissed'
  if (isClosedByBot && (isDismissal || (isIgnored && isWordless(word)))) return 'closed'
  return isDismissal ? 'touched' : undefined
}

/** What GitHub says of a finding's thread, with only insiders' words counted as an answer to it. */
export function priorThreadOf(node: ThreadNode, reader: ThreadReader): PriorThread | null {
  const { botHandle } = reader
  const [root] = node.root.nodes
  const title = root && findingTitleOf(root.body)
  if (!root || !title || !isOwnFinding(node, botHandle)) return null

  const severity = findingSeverityOf(root.body)
  const rest = node.latest.nodes.filter((comment) => comment.url !== root.url)
  const own = rest.filter((comment) => isBotLogin(comment.author?.login, botHandle))
  const others = rest.filter((comment) => !own.includes(comment))
  const word = closingWord(own)
  // GitHub names the bot for what it resolved itself, and nobody for an account that is gone.
  const resolver = node.resolvedBy?.login
  const isClosedByBot = node.isResolved && isBotLogin(resolver, botHandle)
  const isResolved = isClosedByBot || (node.isResolved && isVouchedFor(resolver, reader))
  // Closed by the bot once and open now is the later decision: nothing from before settles it.
  const undone = isResolved ? undefined : word
  const isStanding = (at: string) => !undone || at > undone.at
  const answers = others.filter(
    (comment) => isStanding(comment.createdAt) && isAnswer(comment, reader, undone, severity),
  )
  const downvote = root.reactions.nodes.find(
    ({ createdAt, user }) => isStanding(createdAt) && isVouchedFor(user?.login, reader),
  )
  const downvotedBy = downvote?.user?.login
  // Of what is said to the bot only a decision is an answer.
  const ignore = answers.findLast(({ body }) => isBotMention(body, botHandle))
  // Older versions answered one without a mark.
  const isUnanswered =
    ignore !== undefined && !own.some(({ createdAt }) => createdAt > ignore.createdAt)
  const isFixed = isClosedByBot && isCalledFixed(own, word)
  // Closed for a 👎 that is gone, or by a worker that is: what nobody explains is no answer.
  const isUnexplained = isClosedByBot && !isFixed && isWordless(word) && !downvotedBy

  return {
    path: node.path,
    line: node.line ?? node.originalLine,
    countedOn: (node.line === null ? root.originalCommit : root.commit)?.oid,
    title,
    severity,
    isResolved: isResolved && !isUnexplained,
    closedBy: closerOf(node),
    isOutdated: node.isOutdated,
    downvotedBy,
    ignoredAt: [downvote, ignore]
      .flatMap((word) => word?.createdAt ?? [])
      .sort()
      .at(-1),
    replies: answers.map(replyOf),
    remarks: others.filter((comment) => !answers.includes(comment)).map(replyOf),
    agentReplies: agentRepliesAmong(own),
    rulings: rulingsAmong(own),
    id: node.id,
    url: root.url,
    ...findingIdentityOf(root.body),
    isFixed,
    isUnexplained,
    isWithdrawn: isClosedByBot && word?.said === 'withdrawn',
    isExplained: (isClosedByBot && !isWordless(word)) || undone?.said === 'left_open',
    isReopened: undone !== undefined && undone.said !== 'left_open',
    isBroughtBack: undone?.said === 'restored',
    consoleClosing: consoleClosingOf(
      word,
      isClosedByBot,
      downvotedBy !== undefined || isUnanswered,
    ),
    comment: root.body,
  }
}
