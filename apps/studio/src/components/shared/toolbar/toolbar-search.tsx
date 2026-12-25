import { cn } from '@code-whiskers/ui/lib/utils'
import { IconSearch, IconX } from '@tabler/icons-react'
import { type MouseEvent, useCallback, useRef } from 'react'
import { Shortcut } from '@/components/shared/kbd'
import { isInOverlay, isTyping, useDocumentKeydown } from '@/shared/dom-events'
import {
  SEARCH_FOCUS_KEY,
  TOOLBAR_SEARCH,
  TOOLBAR_SEARCH_BUTTON,
  TOOLBAR_SEARCH_TEXT,
  type ToolbarSearchProps,
} from './lib'

/** Controlled: the caller owns the value (usually the URL) and any debounce. */
export function ToolbarSearch({
  value,
  onValueChange,
  onEnter,
  placeholder,
  className,
}: ToolbarSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const focus = useCallback((event: KeyboardEvent) => {
    if (event.key !== SEARCH_FOCUS_KEY || event.metaKey || event.ctrlKey) return
    if (isTyping(event.target) || isInOverlay(event.target)) return
    event.preventDefault()
    inputRef.current?.focus()
  }, [])
  useDocumentKeydown(focus)

  /** Pressing one leaves the focus in the field, and a phone's keyboard open. */
  const buttonFor = (act: () => void) => ({
    type: 'button' as const,
    className: TOOLBAR_SEARCH_BUTTON,
    onMouseDown: (event: MouseEvent) => event.preventDefault(),
    onClick: () => {
      act()
      inputRef.current?.focus()
    },
  })

  return (
    <label data-toolbar="search" className={cn(TOOLBAR_SEARCH, className)}>
      <IconSearch className="size-3.5 shrink-0 text-muted-foreground" stroke={1.75} />
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') event.currentTarget.blur()
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) onEnter?.()
        }}
        enterKeyHint="search"
        placeholder={placeholder}
        aria-label={placeholder}
        className={TOOLBAR_SEARCH_TEXT}
      />
      {onEnter && (
        <button aria-label="Apply the filter" {...buttonFor(onEnter)}>
          <Shortcut keys={['enter']} className="pointer-coarse:inline-flex" />
        </button>
      )}
      {value ? (
        <button aria-label="Clear search" {...buttonFor(() => onValueChange(''))}>
          <IconX className="size-3.5" stroke={1.75} />
        </button>
      ) : (
        <Shortcut keys={[SEARCH_FOCUS_KEY]} className="group-focus-within/search:hidden" />
      )}
    </label>
  )
}
