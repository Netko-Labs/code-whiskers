import { useEffect } from 'react'
import { tabNameOf } from '../utils'

/**
 * Names the browser tab after a page that stands in for the one at the address. The console can open
 * behind it without a navigation, so the name that was there comes back, unless the router set one.
 */
export function useStandaloneTab(title: string): void {
  useEffect(() => {
    const before = document.title
    const own = tabNameOf(title)
    document.title = own
    return () => {
      if (document.title === own) document.title = before
    }
  }, [title])
}
