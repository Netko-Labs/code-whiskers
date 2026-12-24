import type { HttpFailure } from '../types'
import { MAX_KEPT_ANSWERS } from './constants'
import type { ConditionalHeaders, KeptAnswer, TaggedAnswer } from './types'

const kept = new Map<string, KeptAnswer>()

function keep(question: string, etag: string | undefined, value: unknown): void {
  // Last in the map is asked last: the first one is the one to forget.
  kept.delete(question)
  if (!etag) return
  kept.set(question, { etag, value })
  for (const oldest of kept.keys()) {
    if (kept.size <= MAX_KEPT_ANSWERS) return
    kept.delete(oldest)
  }
}

/**
 * For what is asked over and over: GitHub does not count a question whose answer has not changed.
 * `read` takes from the answer what is worth keeping; whoever gets it must not change it.
 */
export async function askIfChanged<Data, Value>(
  question: string,
  ask: (headers: ConditionalHeaders) => Promise<TaggedAnswer<Data>>,
  read: (data: Data) => Value,
): Promise<Value> {
  const known = kept.get(question)
  try {
    const { data, headers } = await ask(known ? { 'if-none-match': known.etag } : {})
    const value = read(data)
    keep(question, headers?.etag, value)
    return value
  } catch (error) {
    if (!known || (error as HttpFailure | null)?.status !== 304) throw error
    keep(question, known.etag, known.value)
    // SAFETY: a question is always read the same way, so what was kept for it is a Value.
    return known.value as Value
  }
}
