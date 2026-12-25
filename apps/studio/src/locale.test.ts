import { expect, test } from 'bun:test'
import { Glob } from 'bun'

/** A formatter told no language, or `undefined` or `[]`, takes the one of whoever runs it. */
const READERS_LOCALE = /(\.toLocale(Date|Time)?String|\bIntl\.\w+)\(\s*(\)|\[\]|undefined)/
/** One format for a date and its clock reads "Dec 24, 14:02" here and "Dec 24 at 14:02" there. */
const JOINED_BY_THE_BROWSER =
  /\{(?=[^{}]*\bday: ')((?=[^{}]*\bhour: ')|(?=[^{}]*\bweekday: ')(?![^{}]*\bmonth: '))[^{}]*\}/
/** Reads "0s ago" for what just happened; `formatAgo` says "just now". */
const AGE_BY_HAND = /formatAge\([^\n]*\)\} ago/

async function filesWith(pattern: RegExp): Promise<string[]> {
  const found: string[] = []
  for await (const path of new Glob('**/*.{ts,tsx}').scan(import.meta.dir)) {
    if (pattern.test(await Bun.file(`${import.meta.dir}/${path}`).text())) found.push(path)
  }
  return found
}

test('numbers and dates are written in one language, or the server and the browser disagree', async () => {
  expect(await filesWith(READERS_LOCALE)).toEqual([])
})

test('a date and its clock are put together here, for each browser joins them its own way', async () => {
  expect(await filesWith(JOINED_BY_THE_BROWSER)).toEqual([])
})

test('how long ago something was is worded in one place', async () => {
  expect(await filesWith(AGE_BY_HAND)).toEqual(['shared/format-date/utils.ts'])
})
