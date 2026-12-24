import { cn } from '@code-whiskers/ui/lib/utils'
import { IconSquare, IconSquareCheck } from '@tabler/icons-react'
import { type BlockProps, type BlocksProps, toSpans } from './lib'
import { ProseSpans } from './prose-spans'

function Block({ block }: BlockProps) {
  switch (block.kind) {
    case 'paragraph':
      return (
        <p className="m-0">
          <ProseSpans spans={toSpans(block.text)} />
        </p>
      )
    // A bold line and not an `h2`: the page these words land in owns its outline.
    case 'heading':
      return (
        <p className="m-0 not-first:pt-1.5 font-semibold text-foreground">
          <ProseSpans spans={toSpans(block.text)} />
        </p>
      )
    // It wraps: a line cut off at a phone's edge is evidence nobody reads.
    case 'code':
      return (
        <pre className="m-0 whitespace-pre-wrap text-wrap rounded-lg bg-surface-subtle p-3 font-mono text-xs leading-5">
          {block.text}
        </pre>
      )
    case 'rule':
      return <hr className="m-0 border-border" />
    case 'quote':
      return (
        <blockquote className="m-0 flex flex-col gap-2 border-rule-strong border-l-2 pl-3 text-muted-foreground">
          <ProseBlocks blocks={block.blocks} />
        </blockquote>
      )
    case 'table':
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>
                {block.head.map((cell, column) => (
                  <th
                    key={column}
                    className="border-border border-b py-1.5 pr-4 font-medium text-muted-foreground last:pr-0"
                  >
                    <ProseSpans spans={toSpans(cell)} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, line) => (
                <tr key={line} className="border-border border-b last:border-b-0">
                  {row.map((cell, column) => (
                    <td key={column} className="py-1.5 pr-4 align-top last:pr-0">
                      <ProseSpans spans={toSpans(cell)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'list': {
      const List = block.isOrdered ? 'ol' : 'ul'
      const isLoose = block.items.some(({ blocks }) => blocks.length > 1)
      return (
        <List
          start={block.isOrdered ? block.start : undefined}
          className={cn(
            'm-0 flex flex-col pl-4 marker:text-muted-foreground',
            isLoose ? 'gap-2.5' : 'gap-1',
            block.isOrdered ? 'list-decimal' : 'list-disc',
          )}
        >
          {block.items.map(({ isDone, blocks }, line) => {
            const Mark = isDone ? IconSquareCheck : IconSquare
            return (
              <li
                key={line}
                className={cn('[&>:not(svg)+*]:mt-1.5', isDone !== null && 'relative list-none')}
              >
                {isDone !== null && (
                  <Mark
                    role="img"
                    aria-label={isDone ? 'Done' : 'To do'}
                    className="absolute top-1 -left-4 size-3 text-muted-foreground"
                  />
                )}
                <ProseBlocks blocks={blocks} />
              </li>
            )
          })}
        </List>
      )
    }
  }
}

export function ProseBlocks({ blocks }: BlocksProps) {
  return blocks.map((block, index) => <Block key={index} block={block} />)
}
