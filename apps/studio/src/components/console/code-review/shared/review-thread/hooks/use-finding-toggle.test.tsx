import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { type TriageRecord, triageQuery, viewerQuery } from '@/integrations/studio-api'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { VIEWER } from '../../../../shared/console-fixtures'
import { useConsoleStore } from '../../../../use-console-store'
import { finding } from '../../review-fixtures'
import type { ReviewedFinding } from '../../review-model'
import type { FindingToggle } from '../types'
import { useFindingToggle } from './use-finding-toggle'

const BEFORE = 'src/pay.ts:Races on retry'
const said: TriageRecord = {
  scope: 'acme/web',
  itemKind: 'finding',
  itemRef: BEFORE,
  status: 'dismissed',
  assigneeUserId: null,
  snoozedUntil: null,
  note: 'ignored on GitHub by @ada: by design',
  updatedAt: new Date(0),
}

/** The button of a page that knows one dismissal, and what it sends studio. */
async function toggle() {
  const sent: unknown[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (_: unknown, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)))
    return Response.json({ ok: true })
  }) as unknown as typeof fetch)
  const seen: { queryClient?: QueryClient; onToggle?: FindingToggle } = {}
  const Page = () => {
    seen.onToggle = useFindingToggle('Acme/web')
    return null
  }
  await renderPage(<Page />, {
    seed: (queryClient) => {
      seen.queryClient = queryClient
      queryClient.setQueryData(viewerQuery().queryKey, VIEWER)
      queryClient.setQueryData(triageQuery().queryKey, [said])
    },
  })
  openWindow()
  const statusesNow = () =>
    seen.queryClient
      ?.getQueryData(triageQuery().queryKey)
      ?.map(({ itemRef, status, note }) => [itemRef, status, note])
  return {
    press: (entry: ReviewedFinding) => seen.onToggle?.(entry),
    hearOf: (record: TriageRecord) =>
      seen.queryClient?.setQueryData(triageQuery().queryKey, [record]),
    sent,
    statusesNow,
  }
}

/** A finding that was put away under the title it had before. */
const RENAMED: ReviewedFinding = {
  finding: finding('a', 'Two charges for one order', { dismissedAs: [BEFORE] }),
  status: 'answered',
  isDismissed: true,
  reportedBy: {} as ReviewedFinding['reportedBy'],
  settledBy: null,
}

afterEach(() => {
  mock.restore()
  closeWindow()
  useConsoleStore.setState({ toast: null })
})

test('a finding dismissed under an earlier title is brought back under that, and put away again', async () => {
  const page = await toggle()
  page.press(RENAMED)
  expect(page.statusesNow()).toEqual([[BEFORE, 'open', null]])
  useConsoleStore.getState().toast?.onUndo?.()
  expect(page.statusesNow()).toEqual([[BEFORE, 'dismissed', said.note]])
  await Bun.sleep(5)
  const named = { scope: 'Acme/web', itemKind: 'finding', itemRef: BEFORE }
  expect(page.sent).toEqual([
    { ...named, status: 'open' },
    { ...named, status: 'dismissed', note: said.note },
  ])
})

test('an undo leaves what a teammate decided about the finding since, and says who', async () => {
  const page = await toggle()
  page.press(RENAMED)
  const teo = { decidedByUserId: 'u-teo', decidedByName: 'Teo Varga', updatedAt: new Date() }
  page.hearOf({ ...said, ...teo, note: 'as agreed' })
  useConsoleStore.getState().toast?.onUndo?.()
  expect(page.statusesNow()).toEqual([[BEFORE, 'dismissed', 'as agreed']])
  expect(useConsoleStore.getState().toast?.message).toStartWith('Not undone: Teo Varga ')
})
