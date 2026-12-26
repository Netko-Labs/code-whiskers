import { cn } from '@code-whiskers/ui/lib/utils'
import { Fragment } from 'react'
import { ROW_FACT } from '@/components/shared/data-list'
import { FACT_DOT } from '@/shared/facts'
import { stackWords } from '../shared/stack-place'
import type { PullRequestPlaceProps } from './lib'

const ONE_LINE = '@min-2xl/list:truncate'

/**
 * Where it is and whose. A row that folds shows all of it, over as many lines as it takes, but for
 * the branch: the title usually says the same. In a wide list it is one line, where the author gives
 * way first and then the layer of a stack; the number and what holds the pull request back are never
 * cut.
 */
export function PullRequestPlace({ pull, repository, isPaused }: PullRequestPlaceProps) {
  const facts = [
    {
      key: 'number',
      content: (
        <>
          {repository && <span className={ONE_LINE}>{repository}</span>}
          <span className="font-mono">#{pull.number}</span>
        </>
      ),
      className: '@min-2xl/list:max-w-3/5 @min-2xl/list:shrink-0',
    },
    {
      key: 'author',
      content: pull.author && <span className={ONE_LINE}>{pull.author}</span>,
      className:
        '@min-2xl/list:min-w-0 @min-2xl/list:max-w-max @min-2xl/list:flex-1 @min-2xl/list:overflow-hidden @min-4xl/list:max-w-1/4 @min-4xl/list:flex-none',
    },
    { key: 'draft', content: pull.isDraft && 'Draft' },
    { key: 'paused', content: isPaused && pull.state === 'open' && 'Reviews paused' },
    {
      key: 'stack',
      content: pull.stackNumber && <span className={ONE_LINE}>{stackWords(pull)}</span>,
      className: '@min-2xl/list:min-w-0',
    },
  ].filter(({ content }) => content)

  return (
    <span className="min-w-0 flex-1 break-words text-2xs text-muted-foreground @min-2xl/list:flex @min-2xl/list:gap-0.75 @min-2xl/list:overflow-hidden">
      {facts.map(({ key, content, className = '@min-2xl/list:shrink-0' }, index) => (
        <Fragment key={key}>
          <span className={cn(ROW_FACT, '@min-2xl/list:flex', className)}>
            {content}
            {index < facts.length - 1 && FACT_DOT.trimEnd()}
          </span>{' '}
        </Fragment>
      ))}
      {pull.headRef && (
        <span className="flex min-w-0 max-w-max flex-1 gap-0.75 overflow-hidden @max-4xl/list:hidden">
          <span aria-hidden>·</span>
          <span className="truncate font-mono">{pull.headRef}</span>
        </span>
      )}
    </span>
  )
}
