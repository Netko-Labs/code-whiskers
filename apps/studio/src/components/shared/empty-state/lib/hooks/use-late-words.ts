import { useEffect, useState } from 'react'
import { SAID_AFTER_MS } from '../constants'

/** Words for a live region that comes with them: a screen reader skips what is in one from the start. */
export function useLateWords(words: string): string {
  const [said, setSaid] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setSaid(words), SAID_AFTER_MS)
    return () => clearTimeout(timer)
  }, [words])

  return said
}
