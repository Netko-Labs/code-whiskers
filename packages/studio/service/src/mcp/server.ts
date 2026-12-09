import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { registerMemoryTools } from './memory-tools'
import { registerMergeTools } from './merge-tools'
import { registerReviewTools } from './review-tools'
import type { McpCaller } from './types'

const INSTRUCTIONS = `CodeWhiskers reviews every push to a pull request and says when it is mergeable.
Loop: get_pr_context before you start → push → wait_for_review(sha), which returns the to-fix
digest → fix each blocker until its done_when holds (or reply_to_finding "disagree" with
evidence) → push again. A push that changes only docs passes on the last round without a review.
At "mergeable" call merge_pr: it merges with the repository's own method only if merge_readiness
says may_merge, and otherwise says why; hand over with get_merge_brief. Where the review check is
required, merge_pr with auto: true right after opening the PR lets GitHub merge once it passes.
Stop at "needs_human" and hand over the brief.`

/**
 * Stateless: a fresh server and transport per request, so any studio replica answers any call
 * and nothing about the caller outlives it.
 */
export async function handleMcpRequest(request: Request, caller: McpCaller): Promise<Response> {
  const server = new McpServer(
    { name: 'code-whiskers', version: '1.0.0' },
    { instructions: INSTRUCTIONS },
  )
  registerReviewTools(server, caller)
  registerMemoryTools(server, caller)
  registerMergeTools(server, caller)
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  await server.connect(transport)
  try {
    return await transport.handleRequest(request)
  } finally {
    void server.close()
  }
}
