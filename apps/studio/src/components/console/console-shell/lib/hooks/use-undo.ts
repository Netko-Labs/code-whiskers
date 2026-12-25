import { useCallback } from 'react'
import { usePageKeydown } from '../../../shared/page-keys'
import { useConsoleStore } from '../../../use-console-store'

/** Takes back what the toast is about, with `z` from wherever the keyboard is or by its button. */
export function useUndo(onUndo: (() => void) | undefined): () => void {
  const undo = useCallback(() => {
    // First, or it would talk over what the way back says itself.
    useConsoleStore.getState().flash('Undone')
    onUndo?.()
  }, [onUndo])

  usePageKeydown(
    useCallback(
      (event) => {
        if (event.key.toLowerCase() !== 'z') return
        event.preventDefault()
        undo()
      },
      [undo],
    ),
    onUndo !== undefined,
  )
  return undo
}
