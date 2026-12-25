import { cn } from '@code-whiskers/ui/lib/utils'
import { Section } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { blobUrl } from '@/shared/github-url'
import { FilePath } from '../../shared/file-path'
import { isOver } from '../shared/review-model'
import { type ReviewThreadProps, unreadGroups } from './lib'

/** Files that stop an approval because no model read them, and who reads them now. */
export function UnreadFiles({ thread }: ReviewThreadProps) {
  const { facts, slug, latest } = thread
  const isOpen = !isOver(facts)
  const sha = facts.settled?.headSha ?? latest.headSha

  return unreadGroups(facts.unread, isOpen).map(({ title, description, files }) => (
    <Section
      key={title}
      title={
        <span className="flex items-center gap-2">
          <StateRing state="broken" tone={isOpen ? 'warning' : 'neutral'} />
          {title}
        </span>
      }
      description={description}
    >
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {files.map(({ file }) => (
          <li key={file} className="flex min-w-0">
            <a
              href={blobUrl(slug, sha, file)}
              target="_blank"
              rel="noreferrer"
              className={cn(QUIET_LINK, 'flex min-w-0')}
            >
              <FilePath file={file} isWhole />
            </a>
          </li>
        ))}
      </ul>
    </Section>
  ))
}
