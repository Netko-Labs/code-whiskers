import { cn } from '@code-whiskers/ui/lib/utils'
import { PAGE_GROUND } from '@/shared/dom-events'
import { PAGE_SCROLLER, PAGE_WIDTH, type PageBodyProps, type PageProps } from './lib'

/**
 * The scroll container of a route; the shell gives it the inset panel around it. It is positioned so
 * that `sr-only` text scrolls with it: otherwise that text stretches the shell, which then scrolls too.
 */
export function Page({ children, className }: PageProps) {
  return (
    <div
      data-scroll-restoration-id={PAGE_SCROLLER}
      {...{ [PAGE_GROUND]: '' }}
      tabIndex={-1}
      className={cn(
        'relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto outline-none',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function PageBody({ children, width = 'default', className }: PageBodyProps) {
  return (
    <div className={cn('flex flex-col gap-6 px-gutter py-6', PAGE_WIDTH[width], className)}>
      {children}
    </div>
  )
}
