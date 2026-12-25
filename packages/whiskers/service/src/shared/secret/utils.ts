import { createHash, timingSafeEqual } from 'node:crypto'

const digestOf = (secret: string) => createHash('sha256').update(secret).digest()

/** Takes as long for a near miss as for any other, and as long for one of another length. */
export function isSameSecret(expected: string, presented: string): boolean {
  return timingSafeEqual(digestOf(expected), digestOf(presented))
}
