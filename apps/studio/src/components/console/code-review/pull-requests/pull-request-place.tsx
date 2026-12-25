import { cn } from '@code-whiskers/ui/lib/utils'
import type { PullRequestPlaceProps } from './lib'

/**
 * Where it is and whose. In a narrow row the branch goes: the title usually says the same. A long name
 * ends in an ellipsis; the number and what holds the pull request back are never cut.
 */
export function PullRequestPlace({ pull, repository, isPaused }: PullRequestPlaceProps) {
  const parts = [
    {
      key: 'number',
      content: (
        <>
          {repository && <span className="truncate">{repository}</span>}{' '}
          <span className="font-mono">#{pull.number}</span>
        </>
      ),
      className: 'max-w-3/5 shrink-0 gap-1',
    },
    {
      key: 'author',
      content: pull.author && <span className="truncate">{pull.author}</span>,
      className: 'min-w-0 @min-4xl/list:max-w-1/4 @min-4xl/list:shrink-0',
    },
    { key: 'draft', content: pull.isDraft && 'Draft' },
    { key: 'paused', content: isPaused && pull.state === 'open' && 'Reviews paused' },
    {
      key: 'branch',
      content: pull.headRef && <span className="truncate font-mono">{pull.headRef}</span>,
      className: 'min-w-0 @max-4xl/list:hidden',
    },
  ].filter(({ content }) => content)

  return (
    <span className="flex min-w-0 flex-1 gap-1.5 overflow-hidden text-2xs text-muted-foreground">
      {parts.map(({ key, content, className }, index) => (
        <span key={key} className={cn('flex gap-1.5', className ?? 'shrink-0')}>
          {index > 0 && <span aria-hidden>·</span>}
          {content}
        </span>
      ))}
    </span>
  )
}
