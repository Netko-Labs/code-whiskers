import { cn } from '@code-whiskers/ui/lib/utils'
import { GIVES_WAY } from '@/components/shared/data-list'
import { IssueCulprit } from '../shared/issue-ui'
import type { IssuePlaceProps } from './lib'

/**
 * Where it was raised, in which project, and what the ring cannot say of its state. Short of room the
 * last one is what stays: in a narrow row the first gives its place to it.
 */
export function IssuePlace({ culprit, project, note }: IssuePlaceProps) {
  const parts = [
    {
      key: 'culprit',
      content: culprit && <IssueCulprit culprit={culprit} className={cn(GIVES_WAY, 'basis-16')} />,
      isOptional: !!note,
    },
    {
      key: 'project',
      content: project && <span className={cn(GIVES_WAY, 'basis-10')}>{project}</span>,
    },
    { key: 'note', content: note && <span className="min-w-0 truncate">{note}</span> },
  ].filter(({ content }) => content)

  return parts.map(({ key, content, isOptional }, index) => (
    <span key={key} className={cn('contents', isOptional && '@max-2xl/list:hidden')}>
      {content}
      {index < parts.length - 1 && <span aria-hidden>·</span>}
    </span>
  ))
}
