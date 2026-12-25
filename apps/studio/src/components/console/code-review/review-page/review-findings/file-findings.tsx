import { QUIET_LINK } from '@/components/shared/text-link'
import { FilePath } from '../../../shared/file-path'
import { FindingCard } from '../../shared/finding-ui'
import { blobUrl } from '../../shared/review-model'
import type { FileFindingsProps } from '../lib'

export function FileFindings({ file, entries, thread, onToggle }: FileFindingsProps) {
  const sha = thread.basis?.headSha ?? thread.latest.headSha

  return (
    <div className="flex min-w-0 flex-col">
      <h3 className="m-0 flex min-w-0 border-border border-b pb-2">
        <a
          href={blobUrl(thread.slug, sha, file)}
          target="_blank"
          rel="noreferrer"
          className={`${QUIET_LINK} flex min-w-0`}
        >
          <FilePath file={file} isWhole />
        </a>
      </h3>
      {entries.map((entry) => (
        <FindingCard key={entry.finding.id} entry={entry} slug={thread.slug} onToggle={onToggle} />
      ))}
    </div>
  )
}
