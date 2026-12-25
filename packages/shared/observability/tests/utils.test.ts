import { describe, expect, test } from 'bun:test'
import {
  dsnOf,
  environmentOf,
  isIgnoredPath,
  isSenderGone,
  isServerFault,
  isValidDsn,
  refusedRequestOf,
  releaseOf,
} from '../src'

describe('release and environment', () => {
  test('release prefers SENTRY_RELEASE, then the Coolify commit, then dev', () => {
    expect(releaseOf({ SENTRY_RELEASE: 'v1', SOURCE_COMMIT: 'abc' })).toBe('v1')
    expect(releaseOf({ SOURCE_COMMIT: 'abc' })).toBe('abc')
    expect(releaseOf({ SENTRY_RELEASE: '' })).toBe('dev')
  })

  test('environment is explicit, else derived from NODE_ENV', () => {
    expect(environmentOf({ SENTRY_ENVIRONMENT: 'staging', NODE_ENV: 'production' })).toBe('staging')
    expect(environmentOf({ NODE_ENV: 'production' })).toBe('production')
    expect(environmentOf({ NODE_ENV: 'test' })).toBe('development')
  })
})

describe('DSN', () => {
  test('accepts the Sentry shape and rejects the rest', () => {
    expect(isValidDsn('https://pub@whiskers.example.com/42')).toBe(true)
    expect(isValidDsn('http://pub@127.0.0.1:4795/7')).toBe(true)
    expect(isValidDsn('https://whiskers.example.com/42')).toBe(false)
    expect(isValidDsn('https://pub@whiskers.example.com/42/')).toBe(false)
    expect(isValidDsn('https://pub@whiskers.example.com/my-project')).toBe(false)
    expect(isValidDsn('ftp://pub@whiskers.example.com/42')).toBe(false)
    expect(isValidDsn('pub@whiskers')).toBe(false)
  })

  test('a placeholder or malformed DSN reads as unset', () => {
    expect(dsnOf('XXXXXXXXXXXXXXXX')).toBeUndefined()
    expect(dsnOf('')).toBeUndefined()
    expect(dsnOf(undefined)).toBeUndefined()
    expect(dsnOf('https://pub@whiskers.example.com/42')).toBe('https://pub@whiskers.example.com/42')
  })
})

describe('what gets reported', () => {
  test('the ingest paths are always ignored, extra patterns on top', () => {
    expect(isIgnoredPath('/api/7/envelope/')).toBe(true)
    expect(isIgnoredPath('/api/7/store')).toBe(true)
    expect(isIgnoredPath('/api/7/deploys')).toBe(true)
    expect(isIgnoredPath('/otlp/v1/logs')).toBe(true)
    expect(isIgnoredPath('/v1/projects/7/test-event')).toBe(true)
    expect(isIgnoredPath('/v1/projects/7')).toBe(false)
    expect(isIgnoredPath('/api/triage')).toBe(false)
    expect(isIgnoredPath('/webhooks/github', [/^\/webhooks\//])).toBe(true)
  })

  test('deliberate HTTP errors below 500 are not faults', () => {
    expect(isServerFault(new Error('boom'))).toBe(true)
    expect(isServerFault(Object.assign(new Error('nope'), { status: 404 }))).toBe(false)
    expect(isServerFault(Object.assign(new Error('down'), { status: 503 }))).toBe(true)
    expect(isServerFault('text')).toBe(true)
  })
})

describe('what a request got wrong', () => {
  /** The parts of Elysia's errors that are read; both apps are asked for real in their own tests. */
  const invalid = (type: string, ...all: { path: string; message: string }[]) => ({
    status: 422,
    type,
    all,
    value: { password: 's3cret' },
  })

  test('is said by place and expectation, never with what was sent', () => {
    const twice = invalid(
      'body',
      { path: 'name', message: 'expected string' },
      { path: 'root', message: 'nothing to change' },
    )
    expect(refusedRequestOf(twice)).toEqual({
      status: 422,
      refusal: 'body.name: expected string; body: nothing to change',
    })
    const unread = Object.assign(new Error('unexpected "s3cret"'), { status: 400, code: 'parse' })
    expect(refusedRequestOf(unread)).toEqual({ status: 400, refusal: 'the body could not be read' })
  })

  test('has an end, whatever the caller calls things', () => {
    const long = invalid('query', { path: 'x'.repeat(5_000), message: 'unknown' })
    expect(refusedRequestOf(long)?.refusal).toHaveLength(200)
  })

  test('is nothing for a fault, nor when it was GitHub that refused us', () => {
    const revoked = Object.assign(new Error('Bad credentials'), { name: 'HttpError', status: 401 })
    expect(refusedRequestOf(revoked)).toBeNull()
    expect(refusedRequestOf(new Error('boom'))).toBeNull()
    expect(refusedRequestOf({ ...invalid('response'), status: 500 })).toBeNull()
  })
})

test('a sender who went away is told by the read that broke off, not by whatever fails afterwards', () => {
  const gone = new AbortController()
  const request = new Request('https://whiskers.netko.dev/', { signal: gone.signal })
  const broken = new DOMException('The connection was closed.', 'AbortError')
  expect(isSenderGone(broken, request)).toBe(false)
  gone.abort(broken)
  expect(isSenderGone(broken, request)).toBe(true)
  expect(isSenderGone(new Error('the database is away'), request)).toBe(false)
})
