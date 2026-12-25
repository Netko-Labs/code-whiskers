import { useState } from 'react'
import { Prose } from '@/components/shared/prose'
import { firstShown, ShowMore } from '../../shared/show-more'
import { type ChangeLinesProps, WORDS_SHOWN } from './lib'

/** What the reviewer said the change does: a sentence per part of it, the first few to begin with. */
export function ChangeLines({ lines }: ChangeLinesProps) {
  const [isWhole, setWhole] = useState(false)
  const shown = isWhole ? lines : lines.slice(0, firstShown(lines.length, WORDS_SHOWN))

  return (
    <>
      <Prose className="gap-2 text-body">{shown.join('\n\n')}</Prose>
      <ShowMore count={lines.length - shown.length} what="more" onShow={() => setWhole(true)} />
    </>
  )
}
