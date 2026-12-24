import { useEffect, useRef, useState } from 'react'
import { COMMIT_DELAY_MS } from '../constants'

/**
 * A search field that types freely and commits after a pause. Its own commit coming back (trimmed,
 * from the URL) leaves the field alone, so a space typed before the pause stays; a change from
 * anywhere else, like "Clear filters", replaces what it holds.
 */
export function useDebouncedText(value: string, commit: (next: string) => void) {
  const [draft, setDraft] = useState(value)
  const settled = useRef(value.trim())
  const commitRef = useRef(commit)
  commitRef.current = commit

  useEffect(() => {
    if (value.trim() === settled.current) return
    settled.current = value.trim()
    setDraft(value)
  }, [value])

  useEffect(() => {
    if (draft.trim() === settled.current) return
    const timer = setTimeout(() => {
      settled.current = draft.trim()
      commitRef.current(settled.current)
    }, COMMIT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [draft])

  return [draft, setDraft] as const
}
