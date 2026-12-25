import { CursorSchema } from '@code-whiskers/whiskers-domain'
import type { Cursor } from './types'

/** Opaque to clients: base64url of `[sortValue, id]`. */
export function encodeCursor(value: string | number, id: string): string {
  return Buffer.from(JSON.stringify([value, id])).toString('base64url')
}

export function decodeCursor(cursor: string): Cursor | null {
  try {
    const parsed = CursorSchema.safeParse(
      JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')),
    )
    return parsed.success ? { value: parsed.data[0], id: parsed.data[1] } : null
  } catch {
    return null
  }
}
