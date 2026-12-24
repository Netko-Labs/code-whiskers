import { Section } from '@/components/shared/page'
import { CodeBlock } from '../../shared/project-setup'
import { curlExample, mcpCommand, useOrigin } from './lib'

/** What to paste to use a key, with this instance's own address in it. */
export function ApiKeyExamples() {
  const origin = useOrigin()

  return (
    <Section title="Using a key">
      <div className="flex flex-col gap-3">
        <CodeBlock snippet={{ label: 'From a script', code: curlExample(origin) }} />
        <CodeBlock snippet={{ label: 'From Claude Code', code: mcpCommand(origin, 'cw_…') }} />
      </div>
    </Section>
  )
}
