import type { ContractFinding } from '@code-whiskers/whiskers-domain'
import type { ThreadRoot } from '../review/github'
import { findingProse } from '../review/render'
import type { FixRequest, ProposalInput, SuggestionInput } from './types'
import { clampBody } from './utils'

function joined(parts: (string | null)[]): string {
  return parts.filter(Boolean).join('\n\n')
}

function placeOf({ path, startLine, line, isOutdated }: ThreadRoot): string {
  if (line === null || isOutdated) return path
  return startLine && startLine !== line ? `${path}:${startLine}-${line}` : `${path}:${line}`
}

function threadText(thread: ThreadRoot): string {
  return `To fix, raised by ${thread.author} on ${placeOf(thread)}:\n${clampBody(findingProse(thread.body))}`
}

function openText(open: ContractFinding[]): string {
  const items = open.map((finding) => {
    const where = finding.line === null ? finding.file : `${finding.file}:${finding.line}`
    return [
      `- ${finding.severity} · ${where} · ${finding.title}`,
      finding.done_when && `  done when ${finding.done_when}`,
      finding.evidence && `  quotes: ${finding.evidence}`,
    ]
      .filter(Boolean)
      .join('\n')
  })
  return `To fix, open on this pull request:\n${items.join('\n')}`
}

function requestText({ author, body }: FixRequest): string {
  return `Request from @${author}:\n${clampBody(body)}`
}

/** For a suggestion on the thread's own lines. */
export function suggestionPrompt({ thread, excerpt, request }: SuggestionInput): string {
  const { startLine, line } = thread
  return joined([
    threadText(thread),
    `Lines to replace: ${startLine ?? line}-${line} of ${thread.path}`,
    `The file at the pull request's head:\n${excerpt}`,
    requestText(request),
  ])
}

/** For a change told in prose, over what the pull request changes. */
export function proposalPrompt({ thread, open, changes, request }: ProposalInput): string {
  return joined([
    thread && threadText(thread),
    open.length > 0 ? openText(open) : null,
    changes,
    requestText(request),
  ])
}
