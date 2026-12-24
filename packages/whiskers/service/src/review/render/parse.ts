import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { FINDING_MARKER, REACTION_HINT } from './constants'
import { splitHidden } from './hidden'
import type { FindingIdentity, FindingText } from './types'

const FINDING_TITLE = /^\*\*[^*]+\*\*\s+—\s+(.+)$/m
const FINDING_SEVERITY = /^\*\*(critical|high|medium|low)\b/i
const FINDING_CATEGORY = /^\*\*(?:critical|high|medium|low) · ([a-z]+)\*\*/im
const FIX_LEAD = /(?:^|\n\n)\*\*Fix\*\*(?: — |\n\n```\n)/g
const DONE_WHEN = /(?:^|\n\n)_Done when ([^\n]+)_$/

export function findingTitleOf(body: string): string | null {
  return FINDING_TITLE.exec(body)?.[1]?.trim() ?? null
}

export function findingSeverityOf(body: string): LlmFinding['severity'] | null {
  const found = FINDING_SEVERITY.exec(body)?.[1]?.toLowerCase()
  return found === 'critical' || found === 'high' || found === 'medium' || found === 'low'
    ? found
    : null
}

/** The id, round and category the bot wrote into its own comment; older comments carry no id. */
export function findingIdentityOf(body: string): FindingIdentity {
  const marker = FINDING_MARKER.exec(splitHidden(body).hidden)
  return {
    fingerprint: marker?.[1],
    round: marker?.[2] ? Number(marker[2]) : undefined,
    category: FINDING_CATEGORY.exec(body)?.[1]?.toLowerCase(),
  }
}

/** A finding's comment as a person reads it: no reactions hint, nothing hidden. */
export function findingProse(comment: string): string {
  return (splitHidden(comment).said.split(REACTION_HINT)[0] ?? '').trim()
}

/** What `renderFinding` put below the title, taken apart again. */
export function findingTextOf(comment: string): FindingText {
  const text = findingProse(comment).replace(/^[^\n]*\n*/, '')
  const doneWhen = DONE_WHEN.exec(text)
  const rest = doneWhen ? text.slice(0, doneWhen.index) : text
  const lead = [...rest.matchAll(FIX_LEAD)].at(-1)
  if (!lead) return { body: rest, suggestion: null, doneWhen: doneWhen?.[1] ?? null }
  return {
    body: rest.slice(0, lead.index),
    suggestion: rest.slice(lead.index + lead[0].length).replace(/\n```$/, ''),
    doneWhen: doneWhen?.[1] ?? null,
  }
}
