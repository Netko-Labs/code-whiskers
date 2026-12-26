import { useEffect, useRef } from 'react'
import { TOAST_DURATION_MS, TOAST_LONG_DURATION_MS } from '../lib'
import { useConsoleStore } from '../use-console-store'
import { ToastPane } from './toast-pane'

/**
 * The region is there before any toast, because a screen reader skips one that arrives with it. It
 * stands above dialogs, and `aria-live` keeps them from hiding it: a refusal often comes with one open.
 * The bar for picked issues, a small control and its padding high, stays where it is: a toast stands
 * over it.
 */
export function ConsoleToast() {
  const toast = useConsoleStore((s) => s.toast)
  const regionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!toast) return
    const stay = toast.onUndo || toast.isFailure ? TOAST_LONG_DURATION_MS : TOAST_DURATION_MS
    const leave = () => {
      // Someone on their way to Undo, or still reading, keeps it open.
      if (regionRef.current?.matches(':hover, :focus-within')) timer = setTimeout(leave, stay)
      else useConsoleStore.getState().clearToast()
    }
    let timer = setTimeout(leave, stay)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <div
      ref={regionRef}
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-4 bottom-5 z-60 flex justify-center [main:has([data-bulk-bar])_&]:bottom-[calc(var(--control-sm)+2.875rem)]"
    >
      {toast && <ToastPane key={toast.id} toast={toast} />}
    </div>
  )
}
