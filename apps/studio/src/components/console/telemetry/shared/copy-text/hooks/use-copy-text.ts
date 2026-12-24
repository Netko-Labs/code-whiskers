import { useCallback } from 'react'
import { useConsoleStore } from '../../../../use-console-store'

/** Says "copied" once it is: a browser may refuse the clipboard, or have none on plain http. */
export function useCopyText(): (value: string, what: string) => void {
  return useCallback((value, what) => {
    const { flash } = useConsoleStore.getState()
    const copy = async () => navigator.clipboard.writeText(value)
    copy().then(
      () => flash(`${what} copied`),
      () => flash('The browser refused the clipboard'),
    )
  }, [])
}
