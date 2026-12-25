import type { ReviewProvider } from '../../src/review'
import type { PullRequest } from './pull-request'

/** A reviewer that raises what the pull request says it should, and keeps all it is shown. */
export const providerFor = (pull: PullRequest): ReviewProvider => ({
  id: 'openrouter',
  model: 'test/model',
  isAgentic: false,
  checker: null,
  chunkChars: undefined,
  concurrency: 1,
  open: async () => ({
    retry: { maxAttempts: 1, splitsOnTimeout: false },
    review: async (diff, context) => {
      pull.slices.push(diff)
      pull.contexts.push(context)
      return { findings: await pull.raises(diff), summary: 'Adds totals.', verdict: 'approve' }
    },
    recheck: async (question) => {
      pull.questions.push(question)
      return await pull.rules(question)
    },
    close: async () => {},
  }),
  probe: async () => ({ findings: [], summary: '', verdict: 'approve' }),
  status: async () => ({
    provider: 'openrouter',
    model: 'test/model',
    isAgentic: false,
    credentials: [{ name: 'OPENROUTER_API_KEY', isSet: true }],
    executable: null,
    problems: [],
  }),
})
