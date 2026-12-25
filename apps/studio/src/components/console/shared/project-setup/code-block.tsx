import { CodeStep } from './code-step'
import { CODE_PANE, type CodeBlockProps } from './lib'

/** One thing to paste somewhere else. */
export function CodeBlock({ snippet }: CodeBlockProps) {
  return (
    <div className={CODE_PANE}>
      <CodeStep step={{ title: snippet.label, code: snippet.code }} />
    </div>
  )
}
