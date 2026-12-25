import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@code-whiskers/ui/components/dialog'
import { Shortcut } from '@/components/shared/kbd'
import { hasSidebar, SHORTCUT_GROUPS, shortcutsThatWork } from '../lib'
import { useFinalFocus } from '../shared/page-focus'
import { useConsoleStore } from '../use-console-store'

export function ShortcutsSheet() {
  const isOpen = useConsoleStore((s) => s.isShortcutsOpen)

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => useConsoleStore.getState().setShortcutsOpen(next)}
    >
      <DialogContent
        finalFocus={useFinalFocus(isOpen)}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-5 sm:max-w-[680px]"
      >
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            Single keys never fire while you are typing in a field.
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-4 -mb-4 min-h-0 gap-x-8 overflow-y-auto px-4 sm:columns-2">
          {shortcutsThatWork(SHORTCUT_GROUPS, isOpen && hasSidebar()).map((group) => (
            <section key={group.title} className="flex break-inside-avoid flex-col gap-1 pb-5">
              <h3 className="m-0 mb-1 font-medium text-2xs text-muted-foreground">{group.title}</h3>
              {group.entries.map((entry) => (
                <div
                  key={entry.label}
                  className="flex items-center justify-between gap-4 py-1 text-ui"
                >
                  <span className="truncate">{entry.label}</span>
                  <Shortcut keys={entry.keys} className="pointer-coarse:inline-flex" />
                </div>
              ))}
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
