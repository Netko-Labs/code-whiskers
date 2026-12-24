import { expect, test } from 'bun:test'
import { dsnFor, dsnPartsOf } from './dsn'

test('a DSN carries the key and the project, and reads back the same', () => {
  const dsn = dsnFor('https://whiskers.example.com', '42', 'abc')
  expect(dsn).toBe('https://abc@whiskers.example.com/42')
  expect(dsnPartsOf(dsn)).toEqual({
    origin: 'https://whiskers.example.com',
    publicKey: 'abc',
    projectId: '42',
  })
  expect(dsnPartsOf(dsnFor('http://localhost:3000', '1', 'k')).origin).toBe('http://localhost:3000')
})
