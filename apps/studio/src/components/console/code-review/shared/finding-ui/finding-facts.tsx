import { ExternalLink } from '@/components/shared/text-link'
import { blobUrl } from '@/shared/github-url'
import { type FindingProps, factWords } from './lib'

/** How bad, of what kind and since when, then the two places it is on GitHub. */
export function FindingFacts({ entry, slug }: FindingProps) {
  const { finding, reportedBy } = entry
  const { line, file, threadUrl } = finding

  return (
    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-2xs text-muted-foreground">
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
