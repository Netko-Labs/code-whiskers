import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import * as studio from '../../shared/studio/studio-client'
import type { PriorThread } from '../types'
import { learnFromFixed } from './lessons'

const REF = { owner: 'acme', repo: 'shop', prNumber: 41 }

const fixed = (over: Partial<PriorThread> = {}) =>
  ({ title: 'The OTP has no owner', severity: 'high', path: 'src/otp.ts', ...over }) as PriorThread

afterEach(() => mock.restore())

test('the same bug fixed twice is told in the same words, with the commit in the link', () => {
  const told = spyOn(studio, 'postToStudio').mockResolvedValue(true)
  learnFromFixed(REF, 'aaaaaaa1', [fixed()])
  learnFromFixed(REF, 'bbbbbbb2', [fixed(), fixed({ severity: 'medium' })])
  const notes = told.mock.calls.map(([, body]) => body as { body: string; sourceUrl: string })
  expect(notes.map(({ body }) => body)).toEqual([
    'The OTP has no owner (a real high bug here)',
    'The OTP has no owner (a real high bug here)',
  ])
  expect(notes.map(({ sourceUrl }) => sourceUrl)).toEqual([
    'https://github.com/acme/shop/pull/41/commits/aaaaaaa1',
    'https://github.com/acme/shop/pull/41/commits/bbbbbbb2',
  ])
})
