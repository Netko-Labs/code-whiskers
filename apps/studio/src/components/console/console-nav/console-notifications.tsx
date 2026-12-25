import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@code-whiskers/ui/components/popover'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconBell } from '@tabler/icons-react'
import { useState } from 'react'
import { useConsoleStore } from '../use-console-store'
import { type ClassNameProps, NAV_ICON_BUTTON, useNotifications } from './lib'
import { NotificationList } from './notification-list'

export function ConsoleNotifications({ className }: ClassNameProps) {
  const [open, setOpen] = useState(false)
  const notifications = useNotifications()
  const { notes, unreadIds } = notifications
  const unread = unreadIds.size

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(NAV_ICON_BUTTON, 'relative', className)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      >
        <IconBell className="size-4" stroke={1.75} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 size-2 animate-enter-scale rounded-full border-2 border-background bg-severity-error" />
        )}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[380px] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden p-0"
      >
        <div className="flex h-10 shrink-0 items-center justify-between border-border border-b px-3">
          <PopoverTitle className="m-0 text-ui">Notifications</PopoverTitle>
          {unread > 0 && (
            <button
              type="button"
              onClick={() =>
                useConsoleStore.getState().markRead(notes.flatMap((note) => note.news))
              }
              className="focus-ring tap-area rounded-sm text-2xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Mark all as read
            </button>
          )}
        </div>
        <NotificationList notifications={notifications} onLeave={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}
