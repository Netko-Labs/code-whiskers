import { useEffect, useState } from 'react'
import { copyText } from '@/shared/clipboard'
import { useConsoleStore } from '../../../use-console-store'
import { CLIPBOARD_REFUSED, COPIED_MS } from '../constants'
import type { Copier } from '../types'

/** Says so where it was pressed; only a refusal is worth a toast. */
export function useCopy(text: string): Copier {
  const [isCopied, setIsCopied] = useState(false)

  useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [isCopied])

  return {
    isCopied,
    copy: async () => {
      if (await copyText(text)) setIsCopied(true)
      else useConsoleStore.getState().flash(CLIPBOARD_REFUSED)
    },
  }
}
