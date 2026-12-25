import type { ContractFinding } from '@code-whiskers/whiskers-domain'
import type { ThreadRoot } from '../review/github'
import { shareByNeed } from '../review/long-text'
import { findingProse } from '../review/render'
import { clip } from '../shared/words'
import { REQUEST_BODY_LIMIT } from './constants'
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

/** What the reviewer wrote on each: together no longer than one comment may be. */
function wordsOn(open: ContractFinding[]): string[] {
  const words = open.map(({ explanation, proposed_fix: fix }) =>
    [explanation && `why: ${explanation}`, fix && `proposed: ${fix}`].filter(Boolean).join('\n'),
  )
  const rooms = shareByNeed(
    words.map(({ length }) => length),
    REQUEST_BODY_LIMIT,
  )
  return words.map((text, at) => clip(text, rooms[at] ?? 0).replaceAll('\n', '\n  '))
}

function openText(open: ContractFinding[]): string {
  const words = wordsOn(open)
  const items = open.map((finding, at) => {
    const where = finding.line === null ? finding.file : `${finding.file}:${finding.line}`
    return [
      `- ${finding.severity} · ${where} · ${finding.title}`,
      finding.done_when && `  done when ${finding.done_when}`,
      finding.evidence && `  quotes: ${finding.evidence}`,
      words[at] && `  ${words[at]}`,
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
