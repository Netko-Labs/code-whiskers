import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@code-whiskers/ui/components/dialog'
import { Link } from '@tanstack/react-router'
import { Shortcut } from '@/components/shared/kbd'
import { INLINE_LINK } from '@/components/shared/text-link'
import { useSingleKeys } from '@/shared/single-keys'
import { hasSidebar, SHORTCUT_GROUPS, shortcutsThatWork } from '../lib'
import { useFinalFocus } from '../shared/page-focus'
import { useConsoleStore } from '../use-console-store'

export function ShortcutsSheet() {
  const isOpen = useConsoleStore((s) => s.isShortcutsOpen)
  const { isOn: hasSingleKeys } = useSingleKeys()
  const setOpen = (next: boolean) => useConsoleStore.getState().setShortcutsOpen(next)
  const atHand = { isFoldable: isOpen && hasSidebar(), hasSingleKeys }

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      <DialogContent
        finalFocus={useFinalFocus(isOpen)}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-5 sm:max-w-[680px]"
      >
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            {hasSingleKeys
              ? 'Single keys never fire while you are typing in a field.'
              : 'Single keys are off in this browser and left out here.'}{' '}
            <Link
              to="/console/settings/account"
              onClick={() => setOpen(false)}
              className={INLINE_LINK}
            >
              Turn them {hasSingleKeys ? 'off' : 'on'} in Account
            </Link>
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-4 -mb-4 min-h-0 gap-x-8 overflow-y-auto px-4 sm:columns-2">
          {shortcutsThatWork(SHORTCUT_GROUPS, atHand).map((group) => (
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
