import { cn } from '@code-whiskers/ui/lib/utils'
import { ButtonKey, ShortcutButton } from '@/components/shared/kbd'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { focusPage } from '../shared/page-focus'
import { type ToastPaneProps, useUndo } from './lib'

/** Dark in both themes. What worked is only said; what did not is drawn too, as a broken ring. */
export function ToastPane({ toast: { message, isFailure, onUndo } }: ToastPaneProps) {
  const undo = useUndo(onUndo)

  return (
    <div className="dark pointer-events-auto flex max-w-[560px] animate-enter-up items-start gap-2.5 rounded-lg bg-popover px-3.5 py-2.5 text-popover-foreground text-ui shadow-overlay">
      {isFailure && (
        <span className="flex h-lh shrink-0 items-center">
          <StateRing state="broken" tone="error" size="sm" />
        </span>
      )}
      <span className="min-w-0 text-pretty font-medium">{message}</span>
      {onUndo && (
        <ShortcutButton
          isPlain
          type="button"
          aria-keyshortcuts="z"
          onClick={() => {
            undo()
            focusPage()
          }}
          className={cn(
            QUIET_LINK,
            'ml-1 inline-flex h-lh shrink-0 items-center gap-1.5 font-medium text-muted-foreground',
          )}
        >
          Undo
          <ButtonKey name="z" />
        </ShortcutButton>
      )}
    </div>
  )
}
