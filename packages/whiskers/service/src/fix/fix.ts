import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { ContractFinding } from '@code-whiskers/whiskers-domain'
import { getPullRequestContract } from '../queries'
import {
  type BotRequest,
  fetchFileAtRef,
  fetchPrDiff,
  fetchPrHead,
  type PrRef,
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
import { buildFixReply, isProtectedPath } from './utils'

const logger = createLogger('whiskers-fix')

// The request being answered on each PR: one at a time there, few overall, since a mention is
// cheap to post and a model call is not. Per process; a second replica needs a shared lock.
const running = new Map<string, string>()

const keyOf = (ref: PrRef) => `${ref.owner}/${ref.repo}#${ref.prNumber}`
/** GitHub may deliver one comment twice; two requests differ in where, by whom or what. */
const nameOf = ({ thread, author, body }: BotRequest) =>
  JSON.stringify([thread?.id ?? null, author, body])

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
async function proposeFix(ref: PrRef, headSha: string, request: BotRequest): Promise<void> {
  const { thread } = request
  const excerpt = thread && (await excerptOf(ref, headSha, thread))
  if (thread && excerpt) {
    const prompt = suggestionPrompt({ thread, excerpt, request })
    const fix = await generateFix(ANCHORED_SYSTEM, prompt)
    await replyWhereAsked(ref, request, buildFixReply(fix))
    return
  }

  const open = thread ? [] : await openFindings(ref)
  const { text: wish } = parseMention(request.body, whiskersEnvConfig.github.botHandle)
  if (!thread && open.length === 0 && !wish) {
    await replyWhereAsked(ref, request, NOTHING_TO_FIX)
    return
  }
  const diff = await fetchPrDiff(ref)
  const fix = await generateFix(UNANCHORED_SYSTEM, proposalPrompt({ thread, open, diff, request }))
  await replyWhereAsked(ref, request, buildFixReply(fix))
}

/**
 * Answers a request for a fix with one proposal. Whatever keeps it from starting is said where it
 * was asked; what goes wrong after that throws, for the caller to say.
 */
export async function runFix(ref: PrRef, request: BotRequest): Promise<void> {
  const key = keyOf(ref)
  const name = nameOf(request)
  if (running.get(key) === name) {
    logger.info({ ...ref }, 'this fix is already being written — delivery dropped')
    return
  }
  const isFull = running.size >= MAX_CONCURRENT_FIXES
  if (running.has(key) || isFull) {
    logger.warn({ ...ref, running: running.size }, 'fix not started')
    await replyWhereAsked(ref, request, running.has(key) ? ALREADY_FIXING : AT_CAPACITY)
    return
  }
  running.set(key, name)
  try {
    const head = await fetchPrHead(ref)
    if (head.state !== 'open') await replyWhereAsked(ref, request, NOT_OPEN)
    else await proposeFix(ref, head.sha, request)
  } finally {
    running.delete(key)
  }
}
