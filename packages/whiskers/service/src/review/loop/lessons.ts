import type { PrRef } from '../github'
import { postToStudio } from '../studio-client'
import type { PriorThread } from '../types'

const LESSON_SEVERITIES = new Set(['high', 'critical'])
/** Studio takes 600 characters for the whole note. */
const MAX_TITLE_CHARS = 560

/**
 * A blocker a push actually fixed was a real bug in that file: memory keeps it as a lesson so
 * later reviews look harder there. Lower severities are not worth a note. The commit goes in the
 * link, not in the text: studio knows a lesson it has by its words.
 */
export function learnFromFixed(ref: PrRef, headSha: string, fixed: PriorThread[]): void {
  const repo = `${ref.owner}/${ref.repo}`
  for (const thread of fixed) {
    if (!thread.severity || !LESSON_SEVERITIES.has(thread.severity)) continue
    void postToStudio('memory', {
      repo,
      kind: 'lesson',
      body: `${thread.title.slice(0, MAX_TITLE_CHARS)} (a real ${thread.severity} bug here)`,
      paths: [thread.path],
      source: 'fix',
      sourceUrl: `https://github.com/${repo}/pull/${ref.prNumber}/commits/${headSha}`,
      actor: 'whiskers',
    })
  }
}
