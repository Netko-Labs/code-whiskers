import { cn } from '@code-whiskers/ui/lib/utils'
import type { PageHeaderProps } from './lib'

/** For the page of one thing. A list names itself in the top bar and starts at its toolbar. */
export function PageHeader({
  title,
  titleAs: Title = 'h1',
  description,
  icon,
  lead,
  meta,
  actions,
  tabs,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('flex shrink-0 flex-col', tabs && 'border-border border-b', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-gutter pt-6 pb-4">
        <div className="flex min-w-0 flex-1 basis-96 items-start gap-3">
          {lead && <span className="flex min-h-7 shrink-0 items-center">{lead}</span>}
          {icon && (
            <span className="mt-1 flex size-6 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-5">
              {icon}
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <Title className="m-0 text-balance break-words font-semibold text-foreground text-title">
              {title}
            </Title>
            {description && (
              <p className="m-0 max-w-[72ch] text-pretty text-muted-foreground text-ui">
                {description}
              </p>
            )}
            {meta && (
              <div className="wrap-anywhere mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-2xs text-muted-foreground">
                {meta}
              </div>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
      {tabs && <div className="px-gutter">{tabs}</div>}
    </header>
  )
}
