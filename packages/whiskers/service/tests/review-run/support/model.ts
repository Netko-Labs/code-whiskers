import type { LlmFinding, LlmReview } from '@code-whiskers/whiskers-domain'
import { allOpen } from '../../support/rulings'
import type { FakeModel } from './types'

/** Kept where the console keeps it: in studio, not in the worker's env. */
export const MODEL_KEY = 'key-for-tests'

let gate = Promise.withResolvers<void>()

export const model: FakeModel = {
  prompts: [],
  questions: [],
  rules: allOpen,
  findings: [],
  failures: 0,
  cost: 0.01,
  hold: () => {
    const held = Promise.withResolvers<void>()
    gate = held
    return held.resolve
  },
  release: () => gate.resolve(),
}

export function resetModel(): void {
  gate.resolve()
  Object.assign(model, {
    prompts: [],
    questions: [],
    rules: allOpen,
    findings: [],
    failures: 0,
    cost: 0.01,
  })
}

export const blocker = (title: string): LlmFinding => ({
  file: 'src/a.ts',
  line: 2,
  severity: 'high',
  category: 'bug',
  title,
  body: 'Cents do not add up.',
  suggestion: null,
  evidence: 'export const total = 0.1 + 0.2',
  doneWhen: 'the total is an integer',
})

/** A message is one text, or a list of parts. */
const textOf = (content: unknown): string =>
  typeof content === 'string'
    ? content
    : (content as { text?: string }[]).map(({ text }) => text ?? '').join('')
const isAboutBlockers = (text: string) => text.startsWith('Blockers of earlier rounds: ')

function readingOf(findings: LlmFinding[]): LlmReview {
  const verdict = findings.length > 0 ? 'request_changes' : 'approve'
  return { findings, summary: 'Read it all.', verdict }
}

/** Stands where OpenRouter does: the one place a review's money goes. */
export async function answerAsModel(request: Request): Promise<Response> {
  const { messages } = (await request.json()) as { messages: { content: unknown }[] }
  const question = messages.map(({ content }) => textOf(content)).find(isAboutBlockers)
  if (question) model.questions.push(question)
  else model.prompts.push(JSON.stringify(messages))
  if (request.headers.get('authorization') !== `Bearer ${MODEL_KEY}`) {
    return Response.json({ error: { message: 'no such user', code: 401 } }, { status: 401 })
  }
  const { findings } = model
  await gate.promise
  if (model.failures > 0) {
    model.failures -= 1
    return Response.json({ error: { message: 'not this time', code: 400 } }, { status: 400 })
  }
  const said = question ? model.rules(question) : readingOf(findings)
  return Response.json({
    id: 'gen-1',
    object: 'chat.completion',
    created: 1,
    model: 'fake/model',
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content: JSON.stringify(said) },
        finish_reason: 'stop',
      },
    ],
    usage: {
      prompt_tokens: 100,
      completion_tokens: 20,
      total_tokens: 120,
      prompt_tokens_details: { cached_tokens: 40 },
      ...(model.cost !== undefined && { cost: model.cost }),
    },
  })
}
