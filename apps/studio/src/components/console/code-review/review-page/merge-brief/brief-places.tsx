import { countOf } from '@/components/shared/stats'
import { QUIET_LINK } from '@/components/shared/text-link'
import { FilePath } from '../../../shared/file-path'
import { blobUrl } from '../../shared/review-model'
import type { BriefPlacesProps } from '../lib'
import { BriefLine } from './brief-line'

/** Where several findings landed on the way: the code that was hardest to get right. */
export function BriefPlaces({ thread, hotspots }: BriefPlacesProps) {
  if (hotspots.length === 0) return null
  const sha = thread.latest.headSha

  return (
    <BriefLine label="Look closest at">
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {hotspots.map(({ file, findings }) => (
          <li key={file} className="flex min-w-0 flex-wrap items-baseline gap-x-3">
            <a
              href={blobUrl(thread.slug, sha, file)}
              target="_blank"
              rel="noreferrer"
              className={`${QUIET_LINK} flex min-w-0`}
            >
              <FilePath file={file} isWhole />
            </a>
            <span className="text-2xs text-muted-foreground">
              {countOf(findings, 'finding')} landed here
            </span>
          </li>
        ))}
      </ul>
    </BriefLine>
  )
}
