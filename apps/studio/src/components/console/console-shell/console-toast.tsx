import { useEffect, useRef } from 'react'
import { TOAST_DURATION_MS, TOAST_UNDO_DURATION_MS } from '../lib'
import { useConsoleStore } from '../use-console-store'

/**
 * A dark pane in both themes, with words and no color: the same place says "saved" and "refused".
 * The region is there before any toast, because a screen reader skips one that arrives with it. It
 * stands above dialogs, and `aria-live` keeps them from hiding it: a refusal often comes with one open.
 */
export function ConsoleToast() {
  const toast = useConsoleStore((s) => s.toast)
  const regionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!toast) return
    const stay = toast.onUndo ? TOAST_UNDO_DURATION_MS : TOAST_DURATION_MS
    const leave = () => {
      // Someone on their way to Undo keeps it open.
      if (regionRef.current?.matches(':hover, :focus-within')) timer = setTimeout(leave, stay)
      else useConsoleStore.getState().clearToast()
    }
    let timer = setTimeout(leave, stay)
    return () => clearTimeout(timer)
  }, [toast])

  const undo = toast?.onUndo

  return (
    <div
      ref={regionRef}
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-4 bottom-5 z-60 flex justify-center"
    >
      {toast && (
        <div
          key={toast.message}
          className="dark pointer-events-auto flex max-w-[560px] animate-enter-up items-center gap-3 rounded-lg bg-popover px-3.5 py-2.5 text-popover-foreground shadow-overlay"
        >
          <span className="font-medium text-ui">{toast.message}</span>
          {undo && (
            <button
              type="button"
              onClick={() => {
                undo()
                useConsoleStore.getState().clearToast()
              }}
              className="focus-ring rounded-sm font-medium text-muted-foreground text-ui underline-offset-2 hover:text-foreground hover:underline"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
