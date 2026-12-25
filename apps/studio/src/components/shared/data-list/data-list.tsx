import { cn } from '@code-whiskers/ui/lib/utils'
import { type DataListProps, EDGE_LIST, INSET_LIST, useListKeys } from './lib'

export function DataList({
  children,
  label,
  isAnimated = true,
  isInset = false,
  hasOwnKeys,
  className,
}: DataListProps) {
  const keys = useListKeys({ hasOwnKeys })

  return (
    <div
      role="list"
      {...keys}
      aria-label={label}
      className={cn(
        '@container/list flex flex-col',
        isAnimated && 'stagger',
        isInset ? INSET_LIST : EDGE_LIST,
        className,
      )}
    >
      {children}
    </div>
  )
}
