import type { DatabaseSize, StoreRow } from './types'

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const

export function formatBytes(bytes: number): string {
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${BYTE_UNITS[unit]}`
}

/** Largest first, then whatever the listed tables leave of the database: the parts add up. */
export function storeRowsOf({ databaseBytes, stores }: DatabaseSize): StoreRow[] {
  const shareOf = (bytes: number) => (databaseBytes > 0 ? Math.min(1, bytes / databaseBytes) : 0)
  const listed = stores.reduce((sum, { bytes }) => sum + bytes, 0)
  const other = Math.max(0, databaseBytes - listed)
  return [
    ...[...stores]
      .sort((a, b) => b.bytes - a.bytes)
      .map((store) => ({ ...store, share: shareOf(store.bytes) })),
    ...(other > 0
      ? [{ table: null, bytes: other, rows: null, oldest: null, share: shareOf(other) }]
      : []),
  ]
}
