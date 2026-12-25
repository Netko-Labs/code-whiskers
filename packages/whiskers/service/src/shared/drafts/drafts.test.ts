import { afterEach, describe, expect, setSystemTime, test } from 'bun:test'
import { DRAFT_KEPT_MS } from './constants'
import { createDrafts } from './drafts'

afterEach(() => {
  setSystemTime()
})

/** A desk where every draft is numbered, and GitHub takes them or not. */
function desk() {
  let written = 0
  let isDown = false
  const posted: number[] = []
  const draft = createDrafts(async (_question: string) => {
    written += 1
    return written
  })
  const post = async (number: number) => {
    if (isDown) throw new Error('GitHub is down')
    posted.push(number)
  }
  return {
    posted,
    ask: (question: string) => draft(question, post),
    askInVain: async (question: string) => {
      isDown = true
      await expect(draft(question, post)).rejects.toThrow('GitHub is down')
      isDown = false
    },
  }
}

describe('a draft', () => {
  test('that could not be posted is posted by the next try, not written again', async () => {
    const { ask, askInVain, posted } = desk()
    await askInVain('why?')
    await askInVain('why?')
    await ask('another question')
    await ask('why?')
    expect(posted).toEqual([2, 1])
  })

  test('is written anew for whoever asks again after it was posted', async () => {
    const { ask, posted } = desk()
    await ask('why?')
    await ask('why?')
    expect(posted).toEqual([1, 2])
  })

  test('serves two who ask the same at the same time', async () => {
    const { ask, posted } = desk()
    await Promise.all([ask('why?'), ask('why?')])
    expect(posted).toEqual([1, 1])
  })

  test('is not kept for ever', async () => {
    const { ask, askInVain, posted } = desk()
    await askInVain('why?')
    setSystemTime(Date.now() + DRAFT_KEPT_MS)
    await ask('why?')
    expect(posted).toEqual([2])
  })

  test('that came to nothing is tried again', async () => {
    let isBusy = true
    const draft = createDrafts(async (_question: string) => {
      if (isBusy) throw new Error('busy')
      return 'because'
    })
    const posted: string[] = []
    const post = async (answer: string) => void posted.push(answer)
    await expect(draft('why?', post)).rejects.toThrow('busy')
    isBusy = false
    await draft('why?', post)
    expect(posted).toEqual(['because'])
  })
})
