import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { ButtonKey } from '@/components/shared/kbd'
import { PageHeader } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { itemRing } from '../../shared/ring-state'
import { itemPage, OPEN_LABEL, type PaneHeaderProps } from '../lib'

/** The same head as the issue's: its state, its name, where it is from, and the decision. */
export function PaneHeader({ entry, description, meta, actions }: PaneHeaderProps) {
  const { item, status } = entry
  const page = itemPage(item)

  return (
    <PageHeader
      titleAs="h2"
      lead={<StateRing {...itemRing(item, status)} size="lg" />}
      title={
        <span className="line-clamp-4 @4xl:line-clamp-2" title={item.title}>
          {item.title}
        </span>
      }
      description={description}
      meta={
        <>
          {meta}
          {page && (
            <Link
              {...page}
              aria-keyshortcuts="Enter"
              className={cn(QUIET_LINK, 'inline-flex items-center gap-1.5')}
            >
              {OPEN_LABEL[item.kind]}
              <ButtonKey name="enter" />
            </Link>
          )}
        </>
      }
      actions={actions}
      className="[&>div]:pb-6 [&_p]:max-w-none"
    />
  )
}
