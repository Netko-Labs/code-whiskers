import { describe, expect, test } from 'bun:test'
import { formatBytes, storeRowsOf } from './utils'

const table = (name: string, bytes: number) => ({ table: name, bytes, rows: 1, oldest: null })

describe('storeRowsOf', () => {
  test('lists the largest first and names what is left, so the parts add up', () => {
    const rows = storeRowsOf({
      databaseBytes: 100,
      stores: [table('review', 10), table('event', 60)],
    })
    expect(rows.map((row) => [row.table, row.bytes, row.share])).toEqual([
      ['event', 60, 0.6],
      ['review', 10, 0.1],
      [null, 30, 0.3],
    ])
    expect(rows.reduce((sum, row) => sum + row.bytes, 0)).toBe(100)
  })

  test('sizes read a moment apart never leave a negative rest', () => {
    const rows = storeRowsOf({ databaseBytes: 50, stores: [table('event', 60)] })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.share).toBe(1)
  })
})

describe('formatBytes', () => {
  test('one decimal under ten, whole numbers above', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(20 * 1024 * 1024)).toBe('20 MB')
  })
})
