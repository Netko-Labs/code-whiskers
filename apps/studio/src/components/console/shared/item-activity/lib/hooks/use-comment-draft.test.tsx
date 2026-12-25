import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { type Viewer, viewerQuery } from '@/integrations/studio-api'
import { closeWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { useConsoleStore } from '../../../../use-console-store'
import type { CommentDraft } from '../types'
import { useCommentDraft } from './use-comment-draft'

const SUBJECT = { scope: 'project:1', itemKind: 'issue' as const, itemRef: 'issue-1' }

beforeEach(() => {
  const kept = new Map<string, string>()
  const sessionStorage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  }
  Object.assign(globalThis, { window: { sessionStorage } })
})

afterEach(() => {
  mock.restore()
  closeWindow()
  useConsoleStore.setState({ drafts: {}, toast: null })
})

async function commentBox(viewerId = 'mina'): Promise<CommentDraft> {
  let box: CommentDraft | undefined
  const Page = () => {
    box = useCommentDraft(SUBJECT)
    return null
  }
  await renderPage(<Page />, {
    seed: (queryClient) =>
      queryClient.setQueryData(viewerQuery().queryKey, { id: viewerId } as Viewer),
  })
  if (!box) throw new Error('the box did not render')
  return box
}

const typed = () => Object.values(useConsoleStore.getState().drafts)

test('a comment nobody posted yet is still there after a reload', async () => {
  const { setDraft } = await commentBox()
  setDraft('It was the rounding')
  useConsoleStore.setState({ drafts: {} })
  useConsoleStore.getState().restoreDrafts()
  expect(typed()).toEqual(['It was the rounding'])
})

test('it stays its writer’s when somebody else signs in in the same tab', async () => {
  const unanswered = (() => new Promise<Response>(() => {})) as unknown as typeof fetch
  const sent = spyOn(globalThis, 'fetch').mockImplementation(unanswered)
  Object.assign(window, { location: { origin: 'https://studio.test' } })
  const writer = await commentBox('mina')
  writer.setDraft('It was the rounding')
  const next = await commentBox('teo')
  next.post()
  expect(sent).not.toHaveBeenCalled()
  writer.post()
  expect(sent).toHaveBeenCalledTimes(1)
})

test('one that was refused is back in its box, and the reason is said', async () => {
  spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Unauthorized', { status: 401 }))
  const { setDraft, post } = await commentBox()
  setDraft('It was the rounding')
  post()
  expect(typed()).toEqual([''])
  await Bun.sleep(5)
  expect(typed()).toEqual(['It was the rounding'])
  expect(useConsoleStore.getState().toast?.message).toBe(
    'Comment not posted: your session ended. Sign in again. Your draft is back.',
  )
})
