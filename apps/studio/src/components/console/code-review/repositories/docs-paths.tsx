import { cn } from '@code-whiskers/ui/lib/utils'
import { IconChevronRight } from '@tabler/icons-react'
import { type DocsPathsProps, pathsShown } from './lib'

/** What counts as docs here, and the way to change it. */
export function DocsPaths({ repository, editor, className }: DocsPathsProps) {
  const { name, docsPaths } = repository
  const { names, more } = pathsShown(docsPaths)

  return (
    <button
      ref={editor.opener}
      type="button"
      onClick={editor.toggle}
      aria-expanded={editor.isEditing}
      aria-label={[`Change what counts as docs in ${name}: ${names}`, more]
        .filter(Boolean)
        .join(' ')}
      title={docsPaths.join('\n')}
      className={cn(
        'focus-ring tap-area flex min-w-0 items-center gap-1 rounded-sm font-mono text-2xs text-muted-foreground transition-colors hover:text-foreground',
        className,
      )}
    >
      <span className="truncate">{names}</span>
      {more}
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
