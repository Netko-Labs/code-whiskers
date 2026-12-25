import { Section } from '@/components/shared/page'
import { CodeText } from '@/components/shared/prose'
import { basisNote } from '../../shared/review-thread'
import { noFindingsWords, type ReviewThreadProps } from '../lib'

export function NoFindings({ thread }: ReviewThreadProps) {
  if (thread.entries.length > 0) return null
  const note = basisNote(thread)
  return (
    <Section title="Findings" description={note && <CodeText>{note}</CodeText>}>
      <p className="m-0 text-muted-foreground text-ui">{noFindingsWords(thread)}</p>
    </Section>
  )
}
