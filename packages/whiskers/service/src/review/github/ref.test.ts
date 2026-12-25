import { expect, test } from 'bun:test'
import { keyOfPull, nameOfPull } from './ref'

test('a pull request is one, however its repository is spelled, and is shown as it was', () => {
  const [ours, theirs] = [
    { owner: 'Netko-Labs', repo: 'Shop', prNumber: 7 },
    { owner: 'netko-labs', repo: 'shop', prNumber: 7 },
  ]
  expect(keyOfPull(ours)).toBe(keyOfPull(theirs))
  expect(keyOfPull({ ...ours, prNumber: 8 })).not.toBe(keyOfPull(ours))
  expect(nameOfPull(ours)).toBe('Netko-Labs/Shop#7')
})
