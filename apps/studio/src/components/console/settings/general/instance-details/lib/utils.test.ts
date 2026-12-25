import { describe, expect, test } from 'bun:test'
import { versionsOf, workerState } from './utils'

const SHA = 'bc249c6d1f0a4e6b9c2d3e4f5a6b7c8d9e0f1a2b'

describe('versionsOf', () => {
  test('two deploys that differ are told apart by commit, a silent one is not a difference', () => {
    expect(versionsOf(SHA, `f${SHA.slice(1)}`)).toEqual({
      studio: 'bc249c6',
      whiskers: 'fc249c6',
      isSplit: true,
    })
    expect(versionsOf(SHA, SHA).isSplit).toBe(false)
    expect(versionsOf(SHA, null)).toMatchObject({ whiskers: null, isSplit: false })
  })

  test('a named release stays whole', () => {
    expect(versionsOf('dev', 'v1.2.0-rc.1')).toMatchObject({
      studio: 'dev',
      whiskers: 'v1.2.0-rc.1',
    })
  })
})

describe('workerState', () => {
  test('only an answer with its database, to a studio it knows, is quiet', () => {
    expect(workerState({ status: 'ok', latencyMs: 9 })).toEqual({
      state: 'closed',
      tone: 'neutral',
      text: 'Answers in 9ms',
    })
    expect(workerState({ status: 'degraded', latencyMs: 9 }).tone).toBe('error')
    expect(workerState({ status: 'refused', latencyMs: 9 }).state).toBe('broken')
    expect(workerState({ status: 'unreachable', latencyMs: null }).state).toBe('broken')
  })
})
