export const PAGE_BODY_ID = 'console-page'
export const OPEN_DIALOG = '[role="dialog"][data-open]'

/** What moves a page that is longer than the window. */
export const SCROLL_KEYS = [
  ' ',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'Home',
  'End',
]

/** What a page can do with a key by itself: go on to its first control, or scroll. */
export const PAGE_KEYS = ['Tab', 'Shift', ...SCROLL_KEYS]
