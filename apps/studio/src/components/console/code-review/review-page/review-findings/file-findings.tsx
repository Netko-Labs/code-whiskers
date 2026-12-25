import { QUIET_LINK } from '@/components/shared/text-link'
import { FilePath } from '../../../shared/file-path'
import { FindingCard } from '../../shared/finding-ui'
import { blobUrl } from '../../shared/review-model'
import type { FileFindingsProps } from '../lib'

/** A list in the list of files, so the arrow keys go on from one file to the next. */
export function FileFindings({ file, entries, thread, onToggle }: FileFindingsProps) {
  const sha = thread.basis?.headSha ?? thread.latest.headSha

  return (
    <div role="listitem" className="flex min-w-0 flex-col">
      <h3 className="m-0 flex min-w-0 px-gutter">
        <a
          href={blobUrl(thread.slug, sha, file)}
          target="_blank"
          rel="noreferrer"
          className={`${QUIET_LINK} flex min-w-0`}
        >
          <FilePath file={file} isWhole />
        </a>
      </h3>
      <div role="list" aria-label={file} className="flex flex-col [&>*]:rounded-md">
        {entries.map((entry) => (
          <FindingCard
            key={entry.finding.id}
            entry={entry}
            slug={thread.slug}
            onToggle={onToggle}
          />
        ))}
      </div>
    </div>
  )
}
