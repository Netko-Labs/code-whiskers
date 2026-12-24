import { fenced } from '../../shared/llm'
import { findingProse } from '../render'
import type { RulingInput } from './types'

/** Everything a ruling on one disputed finding may rest on, as one question. */
export function rulingPrompt(input: RulingInput): string {
  const { finding, comment, agent, message, files, missing, change } = input
  const where = finding.line === null ? finding.file : `${finding.file}:${finding.line}`
  return [
    `The finding, ${finding.severity}, on ${where}:\n${fenced('finding', findingProse(comment))}`,
    `What the coding agent ${agent} says against it:\n${fenced('objection', message)}`,
    ...files.map(
      ({ path, text }) => `${path} at the pull request's head:\n${fenced('code-at-head', text)}`,
    ),
    missing.length > 0 && `Named above, but not in the repository now: ${missing.join(', ')}`,
    change && `What the pull request changes in ${finding.file}:\n${fenced('change', change)}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}
