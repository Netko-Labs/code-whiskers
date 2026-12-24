import { useEffect, useRef, useState } from 'react'
import { COMMIT_DELAY_MS } from '../constants'

const trimmed = (draft: string) => draft.trim()

/**
 * A search field that types freely and commits after a pause. Its own commit coming back (as `read`,
 * from the URL) leaves the field alone, so a space typed before the pause stays; a change from
 * anywhere else, like "Clear filters", replaces what it holds. `read` is what of the draft counts.
 */
export function useDebouncedText(
  value: string,
  commit: (next: string) => void,
  read: (draft: string) => string = trimmed,
) {
  const [draft, setDraft] = useState(value)
  const settled = useRef(read(value))
  const commitRef = useRef(commit)
  commitRef.current = commit

  useEffect(() => {
    if (read(value) === settled.current) return
    settled.current = read(value)
    setDraft(value)
  }, [value, read])

  useEffect(() => {
    const next = read(draft)
    if (next === settled.current) return
    const timer = setTimeout(() => {
      settled.current = next
      commitRef.current(next)
    }, COMMIT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [draft, read])

  return [draft, setDraft] as const
}
