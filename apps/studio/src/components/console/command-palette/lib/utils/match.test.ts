import { expect, test } from 'bun:test'
import { issueRow, pullRow } from '../../../shared/console-fixtures'
import { issueCommand, pullRequestCommand } from './found'
import { fitOf, needleOf, wordsOf } from './match'

test('a pull request pasted from GitHub is looked for by its name', () => {
  expect(needleOf(' https://github.com/acme/web-app/pull/128/files ')).toBe('acme/web-app#128')
  expect(needleOf('stripe checkout')).toBe('stripe checkout')
  expect(needleOf(' 2a347428-41aa-4c55-9f1c-2b7e0d9a6c11 ')).toBe(
    '2a347428-41aa-4c55-9f1c-2b7e0d9a6c11',
  )
})

test('what was found by a pasted address is on offer, and nothing else is', () => {
  const pasted = 'https://github.com/acme/web-app/pull/128/files'
  const pull = pullRow({ owner: 'acme', repo: 'web-app', number: 128 })
  expect(fitOf(pasted, wordsOf(pullRequestCommand(pull, needleOf(pasted))))).toBeGreaterThan(0)
  expect(fitOf(pasted, ['Pull requests', '', 'reviews'])).toBe(0)
})

test('of a pasted stack trace the server is asked for the error, and what it finds stays', () => {
  const pasted = `Uncaught TypeError: price is undefined ${'at renderLine (basket.tsx:48:21) '.repeat(20)}`
  const asked = needleOf(pasted)
  expect(asked).toBe('TypeError: price is undefined')
  const issue = issueCommand(issueRow({ title: 'Basket is empty' }), 'web', asked)
  expect(fitOf(pasted, wordsOf(issue))).toBeGreaterThan(0)
})

test('of a longer text it is asked for as much as it takes', () => {
  expect(needleOf(`Error: ${'the basket is empty '.repeat(20)}`)).toHaveLength(200)
})
