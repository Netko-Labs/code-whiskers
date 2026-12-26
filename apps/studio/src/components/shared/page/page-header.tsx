import { cn } from '@code-whiskers/ui/lib/utils'
import type { PageHeaderProps } from './lib'

/** For the page of one thing. A list names itself in the top bar and starts at its toolbar. */
export function PageHeader({
  title,
  titleAs: Title = 'h1',
  description,
  lead,
  meta,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('flex shrink-0 flex-col', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-gutter pt-6 pb-4">
        <div className="flex min-w-0 flex-1 basis-96 items-start gap-3">
          {lead && <span className="flex min-h-7 shrink-0 items-center">{lead}</span>}
          <div className="flex min-w-0 flex-col gap-1">
            <Title
              dir="auto"
              className="m-0 max-w-full self-start text-balance break-words font-semibold text-foreground text-title"
            >
              {title}
            </Title>
            {description && (
              <p className="wrap-anywhere m-0 max-w-[72ch] text-pretty text-muted-foreground text-ui">
                {description}
              </p>
            )}
            {meta && (
              <div className="wrap-anywhere mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 pointer-coarse:gap-y-3 text-2xs text-muted-foreground">
                {meta}
              </div>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  )
}
