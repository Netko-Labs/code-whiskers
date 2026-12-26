import { cn } from '@code-whiskers/ui/lib/utils'
import { IconChevronRight } from '@tabler/icons-react'
import { PATH_LIST, type PathListProps, pathsShown } from './lib'

/** One of a repository's lists of paths, and the way to change it. */
export function PathList({ list, repository, editor, className }: PathListProps) {
  const { what, none } = PATH_LIST[list]
  const { names, more } = pathsShown(repository[list], none)

  return (
    <button
      ref={editor.opener}
      type="button"
      onClick={editor.toggle}
      aria-expanded={editor.isEditing}
      aria-label={[`Change what ${what} in ${repository.name}: ${names}`, more]
        .filter(Boolean)
        .join(' ')}
      title={repository[list].join('\n')}
      className={cn(
        'focus-ring tap-area flex min-w-0 items-center gap-1 rounded-sm text-2xs text-muted-foreground transition-colors hover:text-foreground',
        repository[list].length > 0 && 'font-mono',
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
