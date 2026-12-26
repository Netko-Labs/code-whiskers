import { cn } from '@code-whiskers/ui/lib/utils'
import type { SectionProps } from './lib'

/**
 * A heading over its content, without a box: detail pages and settings stack these. The heading's line
 * is as high as a control whether or not it has one, so two beside each other start together, and what
 * can be done about a section stands on that line, never beside the words under it.
 */
export function Section({ title, description, actions, children, className }: SectionProps) {
  return (
    <section className={cn('flex flex-col', description ? 'gap-3' : 'gap-2', className)}>
      <div className="flex flex-col">
        <div className="flex min-h-control-sm flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <h2 className="m-0 min-w-0 font-semibold text-foreground text-ui">{title}</h2>
          {actions && <div className="flex max-w-full shrink-0 items-center gap-2">{actions}</div>}
        </div>
        {description && (
          <p
            className={cn(
              'mb-0 text-pretty text-muted-foreground text-ui',
              /* A finger's heading line is taller; the words close up to it, but not to a button. */
              actions ? 'mt-0' : '-mt-0.5 pointer-coarse:-mt-1.5',
            )}
          >
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  )
}
