/**
 * `read` reads, over /v1 and MCP; `loop` also acts for its holder over MCP: replies, another review
 * of a failed push, context notes, and merges where the repository lets agents merge.
 */
export const API_KEY_SCOPES = ['read', 'loop'] as const
