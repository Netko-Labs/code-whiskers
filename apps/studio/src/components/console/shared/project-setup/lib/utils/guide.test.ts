import { describe, expect, test } from 'bun:test'
import { PLATFORM_IDS, TEST_ERROR_MESSAGE } from '../constants'
import type { GuideStep, PlatformId } from '../types'
import { PLATFORMS } from '../values'
import { firstPlatformOf, guideFor, isPlatformId, serviceNameOf } from './guide'

const KEY = '0123456789abcdef0123456789abcdef'
const DSN = `https://${KEY}@whiskers.example.com/42`
const steps = (platform: PlatformId): GuideStep[] =>
  guideFor(platform, { dsn: DSN, service: 'checkout-api' })
const text = (platform: PlatformId): string =>
  steps(platform)
    .map(({ code }) => code)
    .join('\n')
const step = (platform: PlatformId, title: RegExp): string =>
  steps(platform).find((candidate) => title.test(candidate.title))?.code ?? ''
const jsonOf = (curl: string): unknown => JSON.parse(curl.match(/-d '(.*)'$/)?.[1] ?? '')

describe('guideFor', () => {
  test('every platform can be picked, and none twice', () => {
    expect(PLATFORMS.map(({ id }) => id)).toEqual([...PLATFORM_IDS])
    expect(isPlatformId('cobol')).toBe(false)
  })

  test("every platform's steps carry the project's key and something that proves it", () => {
    for (const id of PLATFORM_IDS) {
      expect(text(id)).toContain(KEY)
      expect(text(id)).toContain(id === 'otlp' ? 'CodeWhiskers test log' : TEST_ERROR_MESSAGE)
      expect(new Set(steps(id).map(({ title }) => title)).size).toBe(steps(id).length)
    }
  })

  test('no step names a variable the SDK never reads, or an option it no longer has', () => {
    for (const id of PLATFORM_IDS) {
      expect(text(id)).not.toMatch(/VITE_SENTRY_DSN|NEXT_PUBLIC_SENTRY_DSN|enableLogs/)
    }
  })

  test('a server is asked to report the test error, never to die of it', () => {
    for (const id of ['node', 'bun', 'python', 'go', 'ruby', 'php', 'java', 'dotnet'] as const) {
      expect(text(id)).not.toMatch(/\b(throw|raise|panic)\b/)
    }
  })

  test("Python's logged errors come in too, which its SDK leaves out unless asked", () => {
    expect(text('python')).toContain('LoggingIntegration(event_level=logging.ERROR)')
  })

  test('the Java steps go inside main without an import', () => {
    const start = step('java', /Start it first in `main\(\)`/)
    expect(start).toStartWith('io.sentry.Sentry.init(')
    expect(start).not.toContain('import ')
    expect(step('java', /Report/)).toStartWith('io.sentry.Sentry.captureException(')
  })

  test('Java is told which package is the app, or an issue names a library as its place', () => {
    expect(step('java', /main/)).toContain('options.addInAppInclude(')
  })

  test('TanStack Start keeps its CSRF check when the guide adds a start.ts', () => {
    expect(step('tanstack-start', /start\.ts/)).toContain('createCsrfMiddleware')
  })

  test('a page that breaks is reported, although React or the router catches it first', () => {
    for (const code of [step('react', /main\.tsx/), step('tanstack-start', /client\.tsx/)]) {
      expect(code).toContain('onCaughtError: Sentry.reactErrorHandler()')
    }
  })
})

describe('the OpenTelemetry steps', () => {
  test('the exporter speaks JSON and its header needs no URL encoding', () => {
    const lines = step('otlp', /JavaScript/).split('\n')
    expect(lines).toContain('OTEL_EXPORTER_OTLP_PROTOCOL=http/json')
    expect(lines).toContain('OTEL_EXPORTER_OTLP_ENDPOINT=https://whiskers.example.com/otlp')
    const header = lines.find((line) => line.startsWith('OTEL_EXPORTER_OTLP_HEADERS=')) ?? ''
    const value = header.slice('OTEL_EXPORTER_OTLP_HEADERS='.length)
    expect(value).toBe(`x-codewhiskers-key=${KEY}`)
    expect(encodeURI(value)).toBe(value)
  })

  test('the exporter names its service, version and environment, and sends no metrics', () => {
    const lines = step('otlp', /JavaScript/).split('\n')
    expect(lines).toContain('OTEL_SERVICE_NAME=checkout-api')
    expect(lines).toContain(
      'OTEL_RESOURCE_ATTRIBUTES=service.version=1.0.0,deployment.environment.name=production',
    )
    expect(lines).toContain('OTEL_METRICS_EXPORTER=none')
    expect(lines.join('')).not.toContain(' ')
  })

  test('PHP hears what makes its SDK read them: without it nothing is sent, and nothing says so', () => {
    const { title } = steps('otlp').find(({ code }) => code.startsWith('OTEL_')) ?? {}
    expect(title).toContain('`OTEL_PHP_AUTOLOAD_ENABLED=true`')
  })

  test('the Collector config is YAML that only names what it defines', () => {
    const config = Bun.YAML.parse(step('otlp', /Collector/)) as {
      receivers: Record<string, unknown>
      exporters: Record<string, { encoding: string }>
      service: { pipelines: Record<string, { receivers: string[]; exporters: string[] }> }
    }
    expect(Object.keys(config.service.pipelines)).toEqual(['logs', 'traces'])
    for (const { receivers, exporters } of Object.values(config.service.pipelines)) {
      expect(receivers.every((name) => name in config.receivers)).toBe(true)
      expect(exporters.map((name) => config.exporters[name]?.encoding)).toEqual(['json'])
    }
  })
})

test('the curl lines send valid JSON to the key they show', () => {
  expect(jsonOf(step('sentry', /without an SDK/))).toMatchObject({ level: 'error' })
  expect(step('sentry', /without an SDK/)).toContain('https://whiskers.example.com/api/42/store/')
  expect(jsonOf(step('otlp', /without an SDK/))).toMatchObject({ resourceLogs: [{}] })
})

test('a service name can be set in a shell without quotes', () => {
  expect(serviceNameOf('Checkout API (EU)')).toBe('checkout-api-eu')
  expect(serviceNameOf('jobs-worker')).toBe('jobs-worker')
  expect(serviceNameOf('支払い')).toBe('app')
})

test('a project that sends logs and traces opens on the steps it follows, any other on an SDK', () => {
  const at = new Date()
  const silent = { lastEventAt: null, lastLogAt: null, lastSpanAt: null }
  expect(firstPlatformOf(silent)).toBe('node')
  expect(firstPlatformOf({ ...silent, lastSpanAt: at })).toBe('otlp')
  expect(firstPlatformOf({ ...silent, lastLogAt: at, lastEventAt: at })).toBe('node')
})
