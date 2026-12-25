import { ERROR_LINE } from './constants'

/** What a pasted stack trace says broke, which is what its issue is called. Other words stay whole. */
export const errorLineOf = (text: string): string => ERROR_LINE.exec(text)?.[0] ?? text.trim()
