import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { type FixTarget, isFixRunning, runFix } from '../fix'
import { answerQuestion, ignoreFinding, tellFailure } from '../mentions'
import {
  commentIdOf,
  fetchBotThreads,
  isInsider,
  isShuttingDown,
  octokitFor,
  type PrRef,
  replyToReviewComment,
  type Suppression,
  suppressedFindings,
} from '../review'
import { readFromStudio } from '../review/studio-client'
import { isBotLogin } from '../shared/bot'
import { busyWith } from '../shared/busy'
import { EXPLAIN_PROMPT, MAX_ATTEMPTS, REACTION_EMOJI } from './constants'
import { threadWatch } from './threads'
import type { PendingReaction, ScannedComment } from './types'
import { dismissalKey, isOwnFinding, pendingReactions, reactionMarker } from './utils'

const logger = createLogger('whiskers-reactions')
const MAX_COMMENT_PAGES = 3
// A handler that keeps failing leaves no marker; stop retrying it every minute.
const attempts = new Map<string, number>()

async function listReviewComments(ref: PrRef): Promise<ScannedComment[]> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const comments: ScannedComment[] = []
  for (let page = 1; page <= MAX_COMMENT_PAGES; page += 1) {
    const { data } = await octokit.request(
      'GET /repos/{owner}/{repo}/pulls/{pull_number}/comments',
      {
        owner: ref.owner,
        repo: ref.repo,
        pull_number: ref.prNumber,
        per_page: 100,
        page,
      },
    )
    for (const c of data) {
      comments.push({
        id: Number(c.id),
        inReplyToId: c.in_reply_to_id ? Number(c.in_reply_to_id) : null,
        author: c.user?.login ?? '',
        path: c.path,
        line: c.line ?? c.original_line ?? null,
        body: c.body,
        reactions: {
          '-1': c.reactions?.['-1'] ?? 0,
          rocket: c.reactions?.rocket ?? 0,
          confused: c.reactions?.confused ?? 0,
        },
      })
    }
    if (data.length < 100) break
  }
  return comments
}

async function reactorOf(ref: PrRef, pending: PendingReaction): Promise<string | null> {
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data } = await octokit.request(
    'GET /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions',
    { owner: ref.owner, repo: ref.repo, comment_id: pending.rootId, content: pending.content },
  )
  const botHandle = whiskersEnvConfig.github.botHandle
  // The `content` filter is GitHub's; the check is ours — another emoji must never authorize this one.
  for (const reaction of data) {
    const { login, type } = reaction.user ?? {}
    if (reaction.content !== pending.content || !login || isBotLogin(login, botHandle)) continue
    if (await isInsider(ref, { login, isBot: type === 'Bot' })) return login
  }
  return null
}

/**
 * Whose 👎 dismisses the finding: nobody's when it was brought back in the console since. The
 * thread is still closed then for the old 👎, or says that it was opened again after it.
 */
async function downvoterOf(ref: PrRef, { rootId }: PendingReaction): Promise<string | undefined> {
  const threads = await fetchBotThreads(ref, whiskersEnvConfig.github.botHandle)
  const thread = threads.find(({ url }) => commentIdOf(url) === String(rootId))
  return thread?.consoleClosing === 'closed' ? undefined : thread?.downvotedBy
}

function targetFor(pending: PendingReaction, author: string, body: string): FixTarget {
  return {
    commentId: pending.rootId,
    path: pending.path,
    startLine: null,
    line: pending.line,
    body,
    author,
  }
}

async function act(ref: PrRef, pending: PendingReaction, login: string) {
  const marker = reactionMarker(pending.content)
  const reason = `reacted ${REACTION_EMOJI[pending.content]}`
  if (pending.command === 'ignore') {
    await ignoreFinding(ref, targetFor(pending, login, ''), reason, marker, true)
  } else if (pending.command === 'explain') {
    await answerQuestion(ref, targetFor(pending, login, ''), EXPLAIN_PROMPT, { marker })
  } else {
    // The marker goes first: a fix can take minutes, and the next scan must not start another.
    await replyToReviewComment(
      ref,
      pending.rootId,
      `Fixing — requested by @${login} with 🚀.${marker}`,
    )
    await runFix(ref, targetFor(pending, login, '@code-whiskers fix'))
  }
}

/**
 * A 🚀 is marked as handled before its fix starts, so its failure is said at once. The others are
 * tried again by the next scans, and only the last failure is said, which marks them handled too.
 */
async function tryActing(ref: PrRef, pending: PendingReaction, login: string, isLast: boolean) {
  try {
    await act(ref, pending, login)
  } catch (error) {
    logger.warn(
      {
        ...ref,
        command: pending.command,
        err: error instanceof Error ? error.message : String(error),
      },
      'reaction command failed',
    )
    if (pending.command !== 'fix' && !isLast) return
    const command = pending.command === 'explain' ? 'question' : pending.command
    const asked = { commentId: pending.rootId, author: login }
    await tellFailure(ref, asked, command, error, reactionMarker(pending.content))
  }
}

/** Acts on every unhandled command reaction on one pull request. */
export async function scanPullRequest(ref: PrRef, watch = threadWatch): Promise<number> {
  const [comments, suppressions] = await Promise.all([
    listReviewComments(ref),
    readFromStudio<Suppression[] | null>(
      'suppressions',
      { scope: `${ref.owner}/${ref.repo}` },
      null,
    ),
  ])
  const { botHandle } = whiskersEnvConfig.github
  // Without studio there is no telling a handled 👎 from a new one; fix and explain still run.
  const dismissed = new Set(suppressedFindings(suppressions.value ?? []).map(dismissalKey))
  const pending = pendingReactions(comments, botHandle, dismissed).filter(
    (reaction) => suppressions.value !== null || reaction.command !== 'ignore',
  )
  let handled = 0
  for (const reaction of pending) {
    const key = `${reaction.rootId}:${reaction.content}`
    const tried = attempts.get(key) ?? 0
    if (tried >= MAX_ATTEMPTS) continue
    // A fix somebody typed is under way; this one waits for the next scan rather than be refused.
    if (reaction.command === 'fix' && isFixRunning(ref)) continue
    const reactor = await reactorOf(ref, reaction)
    const isDownvote = reactor !== null && reaction.command === 'ignore'
    const login = isDownvote ? await downvoterOf(ref, reaction) : reactor
    if (!login) continue
    // The next worker scans too, and has the time to finish what it begins.
    if (isShuttingDown()) return handled
    logger.info({ ...ref, command: reaction.command, login }, 'reaction command')
    attempts.set(key, tried + 1)
    await busyWith(tryActing(ref, reaction, login, tried + 1 >= MAX_ATTEMPTS))
    handled += 1
  }
  await watch.look(
    ref,
    comments.some((comment) => isOwnFinding(comment, botHandle)),
  )
  return handled
}
