import { CodeText } from '@/components/shared/prose'
import { CopyButton } from '../copy-text'
import type { CodeStepProps } from './lib'

/** Long lines wrap, so there is nothing to scroll sideways and nothing cut off on a phone. */
export function CodeStep({ step, number }: CodeStepProps) {
  return (
    <div className="flex gap-3 px-4 py-3.5">
      {number !== undefined && (
        <span className="w-3 shrink-0 font-mono text-2xs text-faint leading-5 tabular-nums">
          {number}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-4">
          <p className="m-0 min-w-0 font-medium text-foreground text-ui">
            <CodeText>{step.title}</CodeText>
          </p>
          <CopyButton
            value={step.code}
            what={step.title.replaceAll('`', '')}
            label="Copy"
            className="-my-0.5 -mr-2 pointer-coarse:-my-1.5"
          />
        </div>
        <pre className="m-0 whitespace-pre-wrap font-mono text-body text-xs leading-5 [overflow-wrap:anywhere]">
          <code>{step.code}</code>
        </pre>
      </div>
    </div>
  )
}
