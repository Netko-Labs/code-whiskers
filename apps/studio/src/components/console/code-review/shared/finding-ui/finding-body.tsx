import { KeyValue, KeyValueList } from '@/components/shared/page'
import { Prose } from '@/components/shared/prose'
import { CodeBlock } from '../../../shared/project-setup'
import { FindingQuote } from './finding-quote'
import { FACT, type FindingProps, factsOf, suggestionParts } from './lib'

/** Why it is a problem, on which lines, and what settles it. */
export function FindingBody({ entry }: Pick<FindingProps, 'entry'>) {
  const { finding } = entry
  const facts = factsOf(entry)
  const { code } = suggestionParts(finding.suggestion)

  return (
    <>
      {finding.body && <Prose className="text-body">{finding.body}</Prose>}
      <FindingQuote finding={finding} />
      {facts.length > 0 && (
        <KeyValueList>
          {facts.map(({ label, text }) => (
            <KeyValue key={label} label={label} className={FACT}>
              <Prose>{text}</Prose>
            </KeyValue>
          ))}
        </KeyValueList>
      )}
      {code && <CodeBlock snippet={{ label: 'Suggestion', code }} />}
    </>
  )
}
