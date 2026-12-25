import { LINE_CHARS } from '../constants'

export function isLongText(text: string, lines: number): boolean {
  return text.length > lines * LINE_CHARS || text.split('\n').length > lines
}
