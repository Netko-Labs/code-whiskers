import { cn } from '@code-whiskers/ui/lib/utils'
import { ExternalLink } from '@/components/shared/text-link'
import { blobUrl } from '../review-model'
import { type FindingFactsProps, factWords } from './lib'

/** How bad, of what kind and since when, then the two places it is on GitHub. */
export function FindingFacts({ entry, slug, className }: FindingFactsProps) {
  const { finding, reportedBy } = entry
  const { line, file, threadUrl } = finding

  return (
    <span
      className={cn(
        'flex flex-wrap items-baseline gap-x-3 gap-y-1 text-2xs text-muted-foreground',
        className,
      )}
    >
      <span>{factWords(entry)}</span>
      <span className="flex gap-3">
        <ExternalLink href={blobUrl(slug, reportedBy.headSha, file, line)} className="text-body">
          {line === null ? 'The file' : `Line ${line}`}
        </ExternalLink>
        {threadUrl && (
          <ExternalLink href={threadUrl} className="text-body">
            Thread
          </ExternalLink>
        )}
      </span>
    </span>
  )
}
