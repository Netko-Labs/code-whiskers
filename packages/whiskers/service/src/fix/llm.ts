import { type LlmFix, LlmFixSchema } from '@code-whiskers/whiskers-domain'
import { generateObject } from 'ai'
import { mentionModel } from '../review/providers'
import { repairText } from '../shared/llm'
import { LLM_TIMEOUT_MS } from './constants'
import type { FixPrompt } from './types'

export const ANCHORED_SYSTEM = `You are the code-whiskers PR review agent. A maintainer asked you
to fix what a review comment says. You get that comment — a finding of the reviewer, or a
person's remark — the lines it is on, and a numbered excerpt of the file at the PR head. Fix
what the comment describes and nothing else. Return "suggestion" as the exact replacement for
those lines — complete lines with correct indentation, no markdown fences, no line numbers.
Keep the change minimal. If replacing those lines cannot fix it (the change belongs elsewhere,
or the request is a question), set suggestion to null and say in "explanation" where and what
to change. Otherwise keep the explanation to one or two sentences.`

export const UNANCHORED_SYSTEM = `You are the code-whiskers PR review agent. A maintainer asked
you to fix something on a pull request. You get what to fix, when it is known — the comment
they replied to, or the reviewer's open findings — and the PR diff. Set "suggestion" to null —
there is no line range to replace — and answer in "explanation" with short markdown: for each
thing to fix, name the file and show the proposed change in a fenced code block. Stay minimal
and in scope; if something cannot be fixed from the diff, say what is missing.`

export async function generateFix(asked: FixPrompt): Promise<LlmFix> {
  const { object } = await generateObject({
    model: await mentionModel(),
    schema: LlmFixSchema,
    ...asked,
    abortSignal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    repairText,
  })
  return object
}
