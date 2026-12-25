import { timingSafeEqual } from 'node:crypto'

/** Takes as long for a near miss as for any other. */
export function isSameSecret(expected: string, presented: string): boolean {
  // Byte lengths, not string lengths: timingSafeEqual throws when they differ.
  const expectedBytes = Buffer.from(expected)
  const presentedBytes = Buffer.from(presented)
  if (expectedBytes.length !== presentedBytes.length) return false
  return timingSafeEqual(expectedBytes, presentedBytes)
}
