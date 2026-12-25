import { expect, test } from 'bun:test'
import { workerSentence } from './utils'

test('reads as a sentence whose variables stand out', () => {
  expect(workerSentence('set GITHUB_APP_ID and INTERNAL_TOKEN on the worker')).toBe(
    'Set `GITHUB_APP_ID` and `INTERNAL_TOKEN` on the worker.',
  )
  expect(workerSentence('the key of the AI reviewer is gone. ')).toBe(
    'The key of the AI reviewer is gone.',
  )
})

test('keeps an ending and backticks the worker wrote itself', () => {
  expect(workerSentence('is `GITHUB_APP_ID` set?')).toBe('Is `GITHUB_APP_ID` set?')
  expect(workerSentence('it answered with 4,000 words of …')).toEndWith('words of …')
})
