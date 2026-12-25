import { UNLISTED_FILES } from '@code-whiskers/studio-domain'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Section } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { blobUrl } from '@/shared/github-url'
import { FilePath } from '../../../shared/file-path'
import { isOver } from '../review-model'
import { isCurrent, type ReviewThreadProps } from '../review-thread'
import { unreadGroups } from './lib'
import { ListHint } from './list-hint'

/** Files that stop an approval because no model read them, and why. */
export function UnreadFiles({ thread }: ReviewThreadProps) {
  const { facts, slug, basis, latest, target } = thread
  const isHeld = isCurrent(thread) && !isOver(facts)
  const sha = (basis ?? latest).headSha

  return unreadGroups(thread).map(({ title, description, files, isListable }) => (
    <Section
      key={title}
      title={
        <span className="flex items-center gap-2">
          <StateRing state="broken" tone={isHeld ? 'warning' : 'neutral'} />
          {title}
        </span>
      }
      description={description}
    >
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {files.map(({ file }) => (
          <li key={file} className="flex min-w-0">
            {file === UNLISTED_FILES ? (
              <FilePath file={file} isWhole />
            ) : (
              <a
                href={blobUrl(slug, sha, file)}
                target="_blank"
                rel="noreferrer"
                className={cn(QUIET_LINK, 'flex min-w-0')}
              >
                <FilePath file={file} isWhole />
              </a>
            )}
          </li>
        ))}
      </ul>
      {isListable && <ListHint repo={target.repo} count={files.length} />}
    </Section>
  ))
}
