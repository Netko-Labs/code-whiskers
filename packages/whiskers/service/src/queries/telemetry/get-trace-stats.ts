import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { numberOrNull, type Row } from '../shared/sql'
import { bucketSql, traceConditions, traceReach, tracesSql } from './conditions'
import { TRACE_WINDOW_MS } from './constants'
import type { TraceFilter, TracePointRow, TraceStats } from './types'
import { bucketPlan, fillTracePoints, windowOf } from './utils'

/** Count, failures and latency of every trace the list pages through, whole-window and per bucket. */
export const getTraceStats = async (filter: TraceFilter, buckets: number): Promise<TraceStats> => {
  const plan = bucketPlan(windowOf(filter.from, filter.to, TRACE_WINDOW_MS), buckets)
  const counted = { ...filter, to: plan.to }
  const rows = (await db.execute(sql`
    with matching as (
      select ${bucketSql('started_at', plan.from, plan.stepMs)} as bucket, is_failed, duration_ms
      from (${tracesSql(counted, traceReach(plan))}) traces
      where ${traceConditions(counted, plan)}
    )
    select bucket, grouping(bucket) = 1 as is_total,
           count(*)::int as count,
           count(*) filter (where is_failed)::int as errors,
           percentile_cont(0.5) within group (order by duration_ms) as p50,
           percentile_cont(0.95) within group (order by duration_ms) as p95,
           max(duration_ms) as slowest
    from matching
    group by grouping sets ((bucket), ())`)) as Row[]

  const figuresOf = (row: Row | undefined) => ({
    count: Number(row?.count ?? 0),
    errors: Number(row?.errors ?? 0),
    p50Ms: numberOrNull(row?.p50),
    p95Ms: numberOrNull(row?.p95),
  })
  const total = rows.find((row) => row.is_total)
  const points: TracePointRow[] = rows
    .filter((row) => !row.is_total)
    .map((row) => ({ bucket: Number(row.bucket), ...figuresOf(row) }))
  return {
    from: plan.from,
    to: plan.to,
    stepMs: plan.stepMs,
    ...figuresOf(total),
    slowestMs: numberOrNull(total?.slowest),
    points: fillTracePoints(points, plan),
  }
}
