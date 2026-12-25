import { afterAll, beforeEach, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import type { RealtimeState } from '@/integrations/realtime'
import { useRealtimeStore } from '@/integrations/realtime/hooks/use-realtime-store'
import { workerPulseQuery } from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { pathsWhere } from '@/shared/read-sources'
import { renderPage } from '@/shared/render-page'
import { WindowStatus } from '../../telemetry/shared/window-status'
import { LiveStatus } from './live-status'

const { queryKey } = workerPulseQuery()
const isUp = (queryClient: QueryClient) => void queryClient.setQueryData(queryKey, 'ok')
const isDown = (queryClient: QueryClient) => failRead(queryClient, queryKey)

/** The server renders a store as it began. */
const startWith = (state: RealtimeState) => {
  useRealtimeStore.getInitialState().state = state
}
beforeEach(() => startWith('connected'))
afterAll(() => startWith('connecting'))

const SIGNS = [
  ['a page that refreshes itself', <LiveStatus key="page" />],
  ['a window that slides', <WindowStatus key="window" search={{}} />],
] as const

test.each(SIGNS)('%s is live while the socket is up and the worker answers', async (_, sign) => {
  expect(await renderPage(sign, { seed: isUp })).toContain('Live')
  expect(await renderPage(sign)).not.toContain('Live')
  expect(await renderPage(sign, { seed: isDown })).not.toContain('Live')
  startWith('reconnecting')
  expect(await renderPage(sign, { seed: isUp })).not.toContain('Live')
})

test('an exact window is paused, whatever the worker does', async () => {
  const exact = { from: Date.UTC(2026, 11, 24, 10), to: Date.UTC(2026, 11, 24, 11) }
  const html = await renderPage(<WindowStatus search={exact} />, { seed: isUp })
  expect(html).toContain('Paused')
  expect(html).not.toContain('Live')
})

test('whoever says "Live" has asked whether it is', async () => {
  const saysIt = await pathsWhere('components', (text) => text.includes('<LiveDot'))
  const asks = await pathsWhere('components', (text) => text.includes('useIsLive('))
  expect(saysIt).toHaveLength(2)
  expect(asks).toEqual(expect.arrayContaining(saysIt))
})
