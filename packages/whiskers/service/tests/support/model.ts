import { spyOn } from 'bun:test'
import { MockLanguageModelV4 } from 'ai/test'
import * as factory from '../../src/review/providers/factory'

const USAGE = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
}

/** What a call to a model ends with that took too long. */
export const timedOut = () => new DOMException('The operation timed out.', 'TimeoutError')

/**
 * Stands in for the model that answers mentions and writes fixes: `answer` gets everything it is
 * told as one text. Returns what it was asked, in order.
 */
export function fakeMentionModel(answer: (asked: string) => string | Promise<string>): string[] {
  const asked: string[] = []
  const model = new MockLanguageModelV4({
    doGenerate: async ({ prompt }) => {
      const text = prompt
        .flatMap(({ content }) =>
          typeof content === 'string'
            ? [content]
            : content.flatMap((part) => (part.type === 'text' ? [part.text] : [])),
        )
        .join('\n\n')
      asked.push(text)
      return {
        content: [{ type: 'text', text: await answer(text) }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: USAGE,
        warnings: [],
      }
    },
  })
  spyOn(factory, 'mentionModel').mockResolvedValue(model)
  return asked
}
