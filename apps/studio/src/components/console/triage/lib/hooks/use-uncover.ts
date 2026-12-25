import { useRouter } from '@tanstack/react-router'
import { useCallback } from 'react'
import { useOpenItem } from './use-open-item'

/**
 * From an item back to the list that it covers. When it was opened from there that is a step back:
 * the list in its place would be there twice, for the phone's own Back to pass once per item read.
 */
export function useUncover(): () => void {
  const { history } = useRouter()
  const show = useOpenItem()

  return useCallback(() => {
    if (history.location.state.isOverList) history.back()
    else show(undefined)
  }, [history, show])
}
