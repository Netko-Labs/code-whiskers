import { useEffect, useState } from 'react'
import { useConsoleStore } from '../../../../use-console-store'
import { COPIED_MS } from '../constants'
import type { Copier } from '../types'

/** Says so where it was pressed; only a refusal is worth a toast. */
export function useCopy(value: string): Copier {
  const [isCopied, setIsCopied] = useState(false)

  useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [isCopied])

  return {
    isCopied,
    copy: () => {
      navigator.clipboard
        .writeText(value)
        .then(() => setIsCopied(true))
        .catch(() => useConsoleStore.getState().flash('The browser refused the clipboard'))
    },
  }
}
