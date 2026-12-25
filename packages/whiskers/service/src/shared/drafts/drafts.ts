import { createHash } from 'node:crypto'
import { DRAFT_KEPT_MS } from './constants'
import type { Draft } from './types'

const keyOf = (asked: unknown) => createHash('sha256').update(JSON.stringify(asked)).digest('hex')

/**
 * Has a model write an answer once, however often it takes to post it: what GitHub did not take is
 * kept for whoever asks exactly the same again. Once posted it is forgotten, so that asking twice
 * gets two answers.
 */
export function createDrafts<Asked, T>(write: (asked: Asked) => Promise<T>) {
  const kept = new Map<string, Draft<T>>()

  function draftFor(asked: Asked): Draft<T> {
    const key = keyOf(asked)
    const known = kept.get(key)
    if (known && Date.now() - known.begunAt < DRAFT_KEPT_MS) return known
    const draft = { writing: write(asked), begunAt: Date.now() }
    kept.set(key, draft)
    return draft
  }

  function forget(draft: Draft<T>): void {
    const isOld = ({ begunAt }: Draft<T>) => Date.now() - begunAt >= DRAFT_KEPT_MS
    for (const [key, other] of kept) if (other === draft || isOld(other)) kept.delete(key)
  }

  return async (asked: Asked, post: (written: T) => Promise<unknown>): Promise<void> => {
    const draft = draftFor(asked)
    const written = await draft.writing.catch((error: unknown) => {
      forget(draft)
      throw error
    })
    await post(written)
    forget(draft)
  }
}
