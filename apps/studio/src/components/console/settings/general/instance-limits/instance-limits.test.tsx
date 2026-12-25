import { describe, expect, test } from 'bun:test'
import { WhiskersReviewerSchema } from '@code-whiskers/studio-domain'
import { instanceReviewerQuery, limitsQuery, limitsRecordSchema } from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { renderPage, wordsOf } from '@/shared/render-page'
import { InstanceLimits } from './instance-limits'

const inEnv = (value: number, variable: string) => ({
  source: 'env',
  variable,
  value,
  fallback: value,
})
const THREE_LIMITS = {
  maxConcurrentReviews: inEnv(3, 'MAX_CONCURRENT_REVIEWS'),
  errorRetentionDays: inEnv(90, 'ERROR_EVENT_RETENTION_DAYS'),
  telemetryRetentionDays: inEnv(7, 'TELEMETRY_RETENTION_DAYS'),
}
const answered = (limits: object) =>
  WhiskersReviewerSchema.parse({
    provider: 'claude',
    model: 'claude-sonnet-5-6',
    isAgentic: true,
    credentials: [],
    executable: null,
    problems: [],
    limits,
  })
const saved = (limits: object) => limitsRecordSchema.parse({ limits, updatedAt: null })

const render = async (worker: object | null, limits: object) =>
  wordsOf(
    await renderPage(<InstanceLimits />, {
      seed: (queryClient) => {
        queryClient.setQueryData(limitsQuery().queryKey, saved(limits))
        const { queryKey } = instanceReviewerQuery()
        if (worker) queryClient.setQueryData(queryKey, answered(worker))
        else failRead(queryClient, queryKey)
      },
    }),
  )

describe('the limits', () => {
  test('say where each number comes from', async () => {
    const page = await render(
      {
        ...THREE_LIMITS,
        ingestErrorsPerMinute: { ...inEnv(50, 'x'), source: 'console', variable: null },
        ingestTelemetryPerMinute: inEnv(30_000, 'INGEST_TELEMETRY_PER_MINUTE'),
      },
      { ingestErrorsPerMinute: 50 },
    )
    expect(page).toContain('Errors from one project')
    expect(page).toContain('INGEST_TELEMETRY_PER_MINUTE')
    expect(page).not.toContain('Unknown')
  })

  test('that an older worker does not have are unknown, and the others still said', async () => {
    const page = await render(THREE_LIMITS, {})
    expect(page).toContain('MAX_CONCURRENT_REVIEWS')
    expect(page.match(/Unknown: Whiskers did not say/g)).toHaveLength(2)
  })

  test('are all unknown while the worker does not answer', async () => {
    const page = await render(null, { errorRetentionDays: 30 })
    expect(page.match(/Unknown: Whiskers did not say/g)).toHaveLength(4)
    expect(page).toContain('Set here')
  })
})
