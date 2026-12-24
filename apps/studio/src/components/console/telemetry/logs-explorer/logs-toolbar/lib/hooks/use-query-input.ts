import { useCallback, useRef, useState } from 'react'
import { usePageKeydown } from '../../../../../shared/page-keys'
import type { QueryInputState } from '../types'
import { FOCUS_KEY } from '../values'

/** The draft is local until Enter; `/` focuses it from anywhere on the page. */
export function useQueryInput(
  initial: string,
  onSubmit: (text: string) => string,
): QueryInputState {
  const [draft, setDraft] = useState(initial)
  const inputRef = useRef<HTMLInputElement>(null)
  usePageKeydown(
    useCallback((event) => {
      if (event.key !== FOCUS_KEY) return
      event.preventDefault()
      inputRef.current?.focus()
    }, []),
  )

  return {
    draft,
    inputRef,
    setDraft,
    submit: () => setDraft(onSubmit(draft)),
    clear: () => setDraft(onSubmit('')),
  }
}
