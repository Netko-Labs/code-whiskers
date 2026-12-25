import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { useConsoleStore } from '../use-console-store'
import type { ToastPaneProps } from './lib'

/** Dark in both themes. What worked is only said; what did not is drawn too, as a broken ring. */
export function ToastPane({ toast: { message, isFailure, onUndo } }: ToastPaneProps) {
  return (
    <div className="dark pointer-events-auto flex max-w-[560px] animate-enter-up items-start gap-2.5 rounded-lg bg-popover px-3.5 py-2.5 text-popover-foreground text-ui shadow-overlay">
      {isFailure && (
        <span className="flex h-lh shrink-0 items-center">
          <StateRing state="broken" tone="error" size="sm" />
        </span>
      )}
      <span className="min-w-0 text-pretty font-medium">{message}</span>
      {onUndo && (
        <button
          type="button"
          onClick={() => {
            onUndo()
            useConsoleStore.getState().clearToast()
          }}
          className={cn(QUIET_LINK, 'ml-1 shrink-0 font-medium text-muted-foreground')}
        >
          Undo
        </button>
      )}
    </div>
  )
}
