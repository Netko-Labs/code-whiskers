import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { ContractFinding } from '@code-whiskers/whiskers-domain'
import { getPullRequestContract } from '../queries'
import {
  fetchFileAtRef,
  fetchPrDiff,
  fetchPrHead,
  fetchThreadRoot,
  type PrRef,
  replyToReviewComment,
  replyWhereAsked,
  type ThreadRoot,
} from '../review/github'
import { parseMention } from '../shared/bot'
import { numberedExcerpt } from '../shared/source'
import {
  ALREADY_FIXING,
  AT_CAPACITY,
  MAX_CONCURRENT_FIXES,
  NOT_OPEN,
  NOTHING_TO_FIX,
} from './constants'
import { ANCHORED_SYSTEM, generateFix, UNANCHORED_SYSTEM } from './llm'
import { proposalPrompt, suggestionPrompt } from './prompt'
import type { FixTarget } from './types'
import { buildFixReply, isProtectedPath } from './utils'

const logger = createLogger('whiskers-fix')

// The request being answered on each PR: one at a time there, few overall, since a mention is
// cheap to post and a model call is not. Per process; a second replica needs a shared lock.
const running = new Map<string, string>()

const keyOf = (ref: PrRef) => `${ref.owner}/${ref.repo}#${ref.prNumber}`
/** GitHub may deliver one comment twice; two requests differ in where, by whom or what. */
const requestOf = ({ commentId, author, body }: FixTarget) =>
  JSON.stringify([commentId, author, body])

export function isFixRunning(ref: PrRef): boolean {
  return running.has(keyOf(ref))
}

/**
 * The code a suggestion can replace. None when the thread's lines have changed since, for a file
 * that gets no one-click change, and for one GitHub does not serve, as those over 1 MB.
 */
async function excerptOf(ref: PrRef, headSha: string, thread: ThreadRoot): Promise<string | null> {
  const { path, startLine, line, isOutdated } = thread
  if (line === null || isOutdated || isProtectedPath(path)) return null
  try {
    return numberedExcerpt(await fetchFileAtRef(ref, path, headSha), startLine ?? line, line)
  } catch (error) {
    logger.warn(
      { ...ref, path, err: error instanceof Error ? error.message : String(error) },
      'file not readable — proposing over the diff',
    )
    return null
  }
}

/** What there is to fix on a pull request nobody pointed at: what blocks it, else what is advised. */
async function openFindings({ owner, repo, prNumber }: PrRef): Promise<ContractFinding[]> {
  const contract = await getPullRequestContract(owner, repo, prNumber)
  if (!contract) return []
  return contract.blockers.length > 0 ? contract.blockers : contract.suggestions
}

/** The bot is read-only: a fix is a committable suggestion on the thread, or prose over the diff. */
async function proposeFix(ref: PrRef, headSha: string, target: FixTarget): Promise<void> {
  const thread = target.commentId === null ? null : await fetchThreadRoot(ref, target.commentId)
  const excerpt = thread && (await excerptOf(ref, headSha, thread))
  if (thread && excerpt) {
    const prompt = suggestionPrompt({ thread, excerpt, request: target })
    const fix = await generateFix(ANCHORED_SYSTEM, prompt)
    await replyToReviewComment(ref, thread.id, buildFixReply(fix))
    return
  }

  const open = thread ? [] : await openFindings(ref)
  const { text: wish } = parseMention(target.body, whiskersEnvConfig.github.botHandle)
  if (!thread && open.length === 0 && !wish) {
    await replyWhereAsked(ref, target, NOTHING_TO_FIX)
    return
  }
  const diff = await fetchPrDiff(ref)
  const fix = await generateFix(
    UNANCHORED_SYSTEM,
    proposalPrompt({ thread, open, diff, request: target }),
  )
  const reply = buildFixReply(fix)
  if (thread) await replyToReviewComment(ref, thread.id, reply)
  else await replyWhereAsked(ref, target, reply)
}

/**
 * Answers a request for a fix with one proposal. Whatever keeps it from starting is said where it
 * was asked; what goes wrong after that throws, for the caller to say.
 */
export async function runFix(ref: PrRef, target: FixTarget): Promise<void> {
  const key = keyOf(ref)
  const request = requestOf(target)
  if (running.get(key) === request) {
    logger.info({ ...ref }, 'this fix is already being written — delivery dropped')
    return
  }
  const isFull = running.size >= MAX_CONCURRENT_FIXES
  if (running.has(key) || isFull) {
    logger.warn({ ...ref, running: running.size }, 'fix not started')
    await replyWhereAsked(ref, target, running.has(key) ? ALREADY_FIXING : AT_CAPACITY)
    return
  }
  running.set(key, request)
  try {
    const head = await fetchPrHead(ref)
    if (head.state !== 'open') await replyWhereAsked(ref, target, NOT_OPEN)
    else await proposeFix(ref, head.sha, target)
  } finally {
    running.delete(key)
  }
}
