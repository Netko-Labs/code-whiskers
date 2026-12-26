import { useCallback } from 'react'
import { type KeyedMenus, useKeyedMenus, usePageKeydown } from '../../../shared/page-keys'
import type { DetailKeysProps, DetailMenu } from '../types'
import { isClosedSince } from '../utils'

/** e finishes or brings back, s snoozes or ends the snooze, i hands over: as the buttons say. */
export function useDetailKeys({
  entry,
  actions,
  isPending,
}: DetailKeysProps): KeyedMenus<DetailMenu>['menuProps'] {
  const { open, menuProps } = useKeyedMenus<DetailMenu>()
  const { done, snoozedUntil } = entry.status

  usePageKeydown(
    useCallback(
      (event) => {
        const pressed = event.key.toLowerCase()
        if (pressed === 'e' && !done) actions.done()
        else if (pressed === 'e' || (pressed === 's' && snoozedUntil)) actions.putBack()
        else if (pressed === 's' && !done) open('snooze')
        else if (pressed === 'i' && !done) open('assign')
        else return
        event.preventDefault()
      },
      [actions, done, snoozedUntil, open],
    ),
    !isPending && !isClosedSince(entry.item),
  )

  return menuProps
}
