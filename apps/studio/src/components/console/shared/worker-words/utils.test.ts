import { expect, test } from 'bun:test'
import { needOf, workerSentence } from './utils'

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

test('what is missing stops the reviews, unless the worker says it stops something else', () => {
  expect(needOf('add X_KEY')).toEqual({
    missing: 'add X_KEY',
    consequence: 'reviews fail without it',
    isForReviews: true,
  })
  expect(needOf('add Y_KEY — mentions and fixes fail without it')).toEqual({
    missing: 'add Y_KEY',
    consequence: 'mentions and fixes fail without it',
    isForReviews: false,
  })
})
