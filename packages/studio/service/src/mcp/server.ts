import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { MAX_INPUT_ELEMENTS, MAX_REQUEST_BYTES } from './constants'
import { guardTools } from './guard'
import { registerMemoryTools } from './memory-tools'
import { registerMergeTools } from './merge-tools'
import { registerReviewTools } from './review-tools'
import type { McpCaller, ToolFaultListener } from './types'

const INSTRUCTIONS = `CodeWhiskers reviews every push to a pull request and says when it is mergeable.
Loop: get_pr_context before you start → push → wait_for_review(sha), again with the same sha
until it returns the to-fix digest → fix each blocker until its done_when holds (or
reply_to_finding "disagree" with evidence) → push again. The fix may be in any file: every review
checks each open blocker against the code. A push starts its review by itself; only when one failed,
or the digest says that part of it got no answer, request_review asks for another. A push that
changes only docs is not read: the last round stands, with its blockers checked again.
At "mergeable" call merge_pr: it merges with the repository's own method only if merge_readiness
says may_merge, and otherwise says why; hand over with get_merge_brief. Where the review check is
required, merge_pr with auto: true right after opening the PR lets GitHub merge once every required
check passes. Each layer of a stack is reviewed by itself; merge_pr on a layer merges it with every
open one below it, so call it on the highest that may go in.
Stop at "needs_human", at "paused" and when a review fails twice, and hand over the brief.`

/**
 * Stateless: a fresh server and transport per request, so any studio replica answers any call
 * and nothing about the caller outlives it. `onFault` hears of a tool that broke.
 */
export async function handleMcpRequest(
  request: Request,
  caller: McpCaller,
  onFault: ToolFaultListener = () => {},
): Promise<Response> {
  const server = new McpServer(
    { name: 'code-whiskers', version: '1.0.0' },
    { instructions: INSTRUCTIONS, maxToolInputElements: MAX_INPUT_ELEMENTS },
  )
  const tools = guardTools(server, onFault)
  registerReviewTools(tools, caller)
  registerMemoryTools(tools, caller)
  registerMergeTools(tools, caller)
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: MAX_REQUEST_BYTES,
  })
  await server.connect(transport)
  try {
    return await transport.handleRequest(request)
  } finally {
    void server.close()
  }
}
