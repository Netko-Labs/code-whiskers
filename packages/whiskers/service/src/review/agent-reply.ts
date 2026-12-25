import { inert, splitHidden } from './render'
import type { AgentReply, AgentReplyKind } from './types'

const MARKER = /<!-- whiskers-agent-reply agent="([^"]{1,100})" kind=(fixed|disagree|question) -->/

const LEAD: Record<AgentReplyKind, string> = {
  fixed: 'says this is fixed',
  disagree: 'disagrees',
  question: 'asks',
}

export function renderAgentReply(agent: string, kind: AgentReplyKind, message: string): string {
  const name = agent.replace(/["\n<>]/g, '').slice(0, 100)
  return `**${name}** (coding agent, via MCP) ${LEAD[kind]}:\n\n${inert(splitHidden(message).said)}\n\n<!-- whiskers-agent-reply agent="${name}" kind=${kind} -->`
}

/** The agent's words without the label line and the marker, or null for any other comment. */
export function parseAgentReply(body: string): AgentReply | null {
  const { said, hidden } = splitHidden(body)
  const match = MARKER.exec(hidden)
  if (!match?.[1] || !match[2]) return null
  const text = said.replace(/^\*\*[^*]+\*\* \(coding agent, via MCP\)[^\n]*\n*/, '').trim()
  return { agent: match[1], kind: match[2] as AgentReplyKind, body: text }
}
