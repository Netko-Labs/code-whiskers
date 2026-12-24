import { useEffect, useState } from 'react'
import { COPIED_MS } from '../constants'
import type { Copier } from '../types'
import { copyOrSay } from '../utils'

/** `isCopied` for as long as it takes to read that it worked. */
export function useCopy(text: string): Copier {
  const [isCopied, setIsCopied] = useState(false)

  useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [isCopied])

  return { isCopied, copy: async () => setIsCopied(await copyOrSay(text)) }
}
