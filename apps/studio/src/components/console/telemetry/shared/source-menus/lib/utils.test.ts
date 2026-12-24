import { describe, expect, test } from 'bun:test'
import type { WhiskersService } from '@/integrations/whiskers'
import { sourcesNote, sourcesOf } from './utils'

const service = (name: string, patch: Partial<WhiskersService>): WhiskersService => ({
  service: name,
  logs: 0,
  logErrors: 0,
  spans: 0,
  spanErrors: 0,
  p50Ms: null,
  p95Ms: null,
  lastSeen: null,
  environments: [],
  ...patch,
})

const SERVICES = [
  service('worker', { logs: 5, environments: ['production'] }),
  service('api', { logs: 90, spans: 40, environments: ['staging', 'production'] }),
  service('edge', { spans: 10, environments: ['preview'] }),
]

describe('sourcesOf', () => {
  test('offers who sent this signal, the busiest first', () => {
    const names = (signal: 'logs' | 'spans') =>
      sourcesOf(SERVICES, signal, undefined).services.map((option) => option.value)
    expect(names('logs')).toEqual(['api', 'worker'])
    expect(names('spans')).toEqual(['api', 'edge'])
  })

  test('environments are the ones the chosen service runs in', () => {
    const names = (chosen?: string) =>
      sourcesOf(SERVICES, 'logs', chosen).environments.map((option) => option.value)
    expect(names()).toEqual(['production', 'staging'])
    expect(names('worker')).toEqual(['production'])
  })
})

describe('sourcesNote', () => {
  const noteOf = (data: WhiskersService[] | undefined, isError = false) =>
    sourcesNote({ data, isError }, 'spans')

  test('says why there is nothing to choose, and nothing while that is not known', () => {
    expect(noteOf(SERVICES)).toBeUndefined()
    expect(noteOf([service('worker', { logs: 5 })])).toBe('No service sent spans in this window')
    expect(noteOf(undefined)).toBeUndefined()
    expect(noteOf(undefined, true)).toBe('The list did not load')
  })

  test('says that some are missing when the worker had more than it answers with', () => {
    const pods = Array.from({ length: 200 }, (_, index) => service(`pod-${index}`, { spans: 1 }))
    expect(noteOf(pods)).toBe('Only the 200 busiest services')
  })
})
