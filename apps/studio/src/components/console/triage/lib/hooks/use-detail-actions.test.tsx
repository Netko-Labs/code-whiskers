import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { itemOf, pullRow } from '../../../shared/console-fixtures'
import { useConsoleStore } from '../../../use-console-store'
import type { Decisions } from '../types'
import { useDetailActions } from './use-detail-actions'

const ITEM = itemOf({ pulls: [pullRow()] })
const TARGET = { scope: 'acme/web', itemKind: 'review', itemRef: '#7' } as const

afterEach(() => {
  mock.restore()
  closeWindow()
  useConsoleStore.setState({ toast: null })
})

test('a decision that failed says of what, because the next item is open by then', async () => {
  let actions: Decisions | undefined
  const Page = () => {
    actions = useDetailActions(ITEM, TARGET)
    return null
  }
  await renderPage(<Page />)
  spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'))
  // Only now: a render with a window is not the server's.
  openWindow()

  actions?.done()
  await Bun.sleep(5)
  expect(useConsoleStore.getState().toast?.message).toStartWith(`${ITEM.handle} was not changed: `)
})
