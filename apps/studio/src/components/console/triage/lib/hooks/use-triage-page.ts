import { useIsMobile } from '@code-whiskers/ui/hooks/use-mobile'
import { useEffect } from 'react'
import { useListSearch } from '../../../shared/list-search'
import type { TriagePage, TriageViewProps } from '../types'
import { notHereNote } from '../utils'
import { useSelection } from './use-selection'
import { useShowTriage } from './use-show-triage'
import { useTriageModel } from './use-triage-model'
import { useUncover } from './use-uncover'

/** The list, what is open beside it, and how the address changes either. */
export function useTriagePage({ bucket, search }: TriageViewProps): TriagePage {
  const words = useListSearch()
  const [typed, setTyped] = words
  const model = useTriageModel({ bucket, search, words: typed })
  const show = useShowTriage()
  const uncover = useUncover()
  const isMobile = useIsMobile()
  const { entries, beyond, isSettled, follow } = model
  const { selected, place } = useSelection({
    entries,
    view: `${model.view}|${model.words}`,
    requestedId: search.sel,
    isSettled,
    notHere: notHereNote(model),
    follow,
  })

  // Everything that was read is dealt with, and more waits behind it.
  const isDry = entries.length === 0 && !model.words && beyond.hasMore
  const { isLoading, isError, read } = beyond
  useEffect(() => {
    if (isDry && !isLoading && !isError) read()
  }, [isDry, isLoading, isError, read])

  return {
    model,
    selected,
    place,
    words,
    show,
    clear: () => {
      setTyped('')
      show({ filter: undefined, q: undefined })
    },
    uncover,
    // Beside the list the first item opens by itself; covering it takes a tap.
    isDetailOpen: isMobile
      ? search.sel !== undefined && (!isSettled || !!selected)
      : entries.length > 0 || !isSettled || !!selected,
  }
}
