import { cn } from '@code-whiskers/ui/lib/utils'
import { CodeStep } from './code-step'
import { CODE_PANE, type CodeBlockProps } from './lib'

/** One thing to paste somewhere else. */
export function CodeBlock({ snippet, className }: CodeBlockProps) {
  return (
    <div className={cn(CODE_PANE, className)}>
      <CodeStep step={{ title: snippet.label, code: snippet.code }} />
    </div>
  )
}
