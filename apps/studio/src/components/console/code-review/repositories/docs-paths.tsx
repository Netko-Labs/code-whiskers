import { cn } from '@code-whiskers/ui/lib/utils'
import { IconChevronRight } from '@tabler/icons-react'
import { type DocsPathsProps, pathsLabel } from './lib'

/** What counts as docs here, and the way to change it. */
export function DocsPaths({ repository, editor, className }: DocsPathsProps) {
  const { name, docsPaths } = repository
  return (
    <button
      ref={editor.opener}
      type="button"
      onClick={editor.toggle}
      aria-expanded={editor.isEditing}
      aria-label={`Change what counts as docs in ${name}: ${pathsLabel(docsPaths)}`}
      title={docsPaths.join('\n')}
      className={cn(
        'focus-ring tap-area flex min-w-0 items-center gap-1 rounded-sm text-muted-foreground transition-colors hover:text-foreground',
        className,
      )}
    >
      <span className="truncate font-mono text-2xs">{pathsLabel(docsPaths)}</span>
      <IconChevronRight
        aria-hidden
        stroke={1.75}
        className={cn(
          'size-3 shrink-0 transition-transform duration-fast',
          editor.isEditing && 'rotate-90',
        )}
      />
    </button>
  )
}
