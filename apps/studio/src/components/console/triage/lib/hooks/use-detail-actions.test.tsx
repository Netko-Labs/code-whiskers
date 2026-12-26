import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { type AnyRouter, useRouter } from '@tanstack/react-router'
import { type TriageRecord, triageQuery, viewerQuery } from '@/integrations/studio-api'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { itemOf, pullRow, triageRecord, VIEWER } from '../../../shared/console-fixtures'
import { useConsoleStore } from '../../../use-console-store'
import type { Decisions } from '../types'
import { useDetailActions } from './use-detail-actions'
import { useOpenItem } from './use-open-item'

const ITEM = itemOf({ pulls: [pullRow()] })
const WAITING = {
  done: false,
  snoozedUntil: null,
  assigneeUserId: null,
  decidedAt: null,
  decidedBy: null,
}
const TARGET = { scope: 'acme/web', itemKind: 'review', itemRef: '#7' } as const

afterEach(() => {
  mock.restore()
  closeWindow()
  useConsoleStore.setState({ toast: null })
})

/** The actions of an item nobody decided about yet, as its page has them. */
async function detail(search = '') {
  const seen: {
    queryClient?: QueryClient
    actions?: Decisions
    router?: AnyRouter
    correct?: (id: string) => void
    pick?: (id: string) => void
  } = {}
  const Page = () => {
    seen.router = useRouter()
    seen.correct = useOpenItem('correction')
    seen.pick = useOpenItem()
    seen.actions = useDetailActions({ item: ITEM, status: WAITING }, TARGET)
    return null
  }
  await renderPage(<Page />, {
    search,
    seed: (queryClient) => {
      seen.queryClient = queryClient
      queryClient.setQueryData(viewerQuery().queryKey, VIEWER)
    },
  })
  const { queryClient, actions, router, correct, pick } = seen
  if (!queryClient || !actions || !router || !correct || !pick)
    throw new Error('the page did not render')
  router.navigate = async (options) => {
    const { publicHref, state } = router.buildLocation(options as never)
    router.history.replace(publicHref, state)
  }
  // Only now: a render with a window is not the server's.
  openWindow()
  const key = triageQuery().queryKey
  return {
    actions,
    correct,
    pick,
    selected: () => new URLSearchParams(router.history.location.search).get('sel'),
    hearOf: (patch: Partial<TriageRecord>) =>
      queryClient.setQueryData(key, [triageRecord({ ...TARGET, ...patch })]),
    recordNow: () => queryClient.getQueryData(key)?.[0],
  }
}

const said = () => useConsoleStore.getState().toast?.message

/** The toast is the last a refusal does. */
async function refusal() {
  while (!said()?.includes('was not changed')) await Bun.sleep(0)
}

test('a decision that failed says of what, because the next item is open by then', async () => {
  const { actions } = await detail()
  spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'))
  actions.done()
  await refusal()
  expect(said()).toStartWith(`${ITEM.handle} was not changed: `)
})

describe('an undo', () => {
  const undo = () => useConsoleStore.getState().toast?.onUndo?.()

  beforeEach(() => {
    spyOn(globalThis, 'fetch').mockImplementation((async () =>
      Response.json({ ok: true })) as unknown as typeof fetch)
  })

  test('takes back what is still one’s own', async () => {
    const { actions, recordNow } = await detail()
    actions.done()
    expect(recordNow()?.status).toBe('archived')
    undo()
    expect(recordNow()?.status).toBe('open')
  })

  test('leaves what a teammate decided since, and says who', async () => {
    const { actions, hearOf, recordNow } = await detail()
    actions.done()
    hearOf({ status: 'snoozed', decidedByUserId: 'u-teo', decidedByName: 'Teo Varga' })
    undo()
    expect(recordNow()?.status).toBe('snoozed')
    expect(said()).toBe('Not undone: Teo Varga changed it since.')
  })

  test('leaves it with whoever it was handed to since', async () => {
    const { actions, hearOf, recordNow } = await detail()
    actions.assignTo(null)
    hearOf({ assigneeUserId: 'u-teo' })
    undo()
    expect(recordNow()?.assigneeUserId).toBe('u-teo')
  })
})

test.each(['automatic', 'picked', 'implicit'])(
  'a refused decision respects the %s selection',
  async (which) => {
    const pane = await detail(which === 'implicit' ? '' : '?sel=acme%2Fweb%237')
    const reply = Promise.withResolvers<Response>()
    spyOn(globalThis, 'fetch').mockReturnValue(reply.promise)
    pane.actions.done()
    if (which !== 'implicit') pane.correct('next')
    if (which === 'picked') pane.pick('another')
    reply.reject(new TypeError('offline'))
    await refusal()
    expect(pane.selected()).toBe(which === 'picked' ? 'another' : ITEM.id)
  },
)
