import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { limitsReport } from '../../limits'
import { EXACT_COUNT_LIMIT, STORES } from './constants'
import type { InstanceStats, StoreStats } from './types'
import { asDate } from './utils'

type Row = Record<string, unknown>

function known(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value)
}

function num(value: unknown): number {
  return known(value) ?? 0
}

function first(result: unknown): Row {
  return ((result as Row[])[0] ?? {}) as Row
}

async function storeStats(table: string, oldestColumn: string): Promise<StoreStats> {
  const name = sql.identifier(table)
  const column = sql.identifier(oldestColumn)
  const meta = first(
    await db.execute(sql`
      select pg_total_relation_size(${table}::regclass) as bytes,
             greatest(reltuples, 0)::bigint as estimate
      from pg_class where oid = ${table}::regclass`),
  )
  const isEstimate = num(meta.estimate) > EXACT_COUNT_LIMIT
  const counted = first(
    await db.execute(
      isEstimate
        ? sql`select min(${column}) as oldest from ${name}`
        : sql`select count(*)::bigint as rows, min(${column}) as oldest from ${name}`,
    ),
  )
  return {
    table,
    bytes: num(meta.bytes),
    rows: isEstimate ? num(meta.estimate) : num(counted.rows),
    isEstimate,
    oldest: counted.oldest ? asDate(counted.oldest) : null,
  }
}

/** What this worker is holding and whether it keeps up — for an operator, not a bill. */
export const getInstanceStats = async (): Promise<InstanceStats> => {
  const [limits, size, reviews, events, ...stores] = await Promise.all([
    limitsReport(),
    db.execute(sql`select pg_database_size(current_database()) as bytes`),
    db.execute(sql`
      select
        count(*) filter (where status <> 'superseded' and created_at > now() - interval '24 hours') as reviews_24h,
        count(*) filter (where status <> 'superseded' and created_at > now() - interval '7 days') as reviews_7d,
        count(*) filter (where status = 'failed' and created_at > now() - interval '7 days') as failed_7d,
        count(*) filter (where status in ('pending', 'running')) as in_flight,
        count(*) filter (where status = 'completed') as completed,
        percentile_cont(0.5) within group (order by extract(epoch from completed_at - created_at))
          filter (where status = 'completed' and created_at > now() - interval '7 days') as median_seconds,
        coalesce(sum(input_tokens) filter (where created_at > now() - interval '7 days'), 0) as input_7d,
        coalesce(sum(output_tokens) filter (where created_at > now() - interval '7 days'), 0) as output_7d,
        coalesce(sum(reasoning_tokens) filter (where created_at > now() - interval '7 days'), 0) as reasoning_7d,
        count(*) filter (where input_tokens is not null and created_at > now() - interval '7 days') as metered_7d,
        sum(cost_usd) filter (where created_at > now() - interval '7 days') as cost_7d,
        count(cost_usd) filter (where created_at > now() - interval '7 days') as priced_7d,
        avg(turns) filter (where created_at > now() - interval '7 days') as turns_7d,
        (array_agg(model order by created_at desc) filter (where model is not null))[1] as model
      from review`),
    db.execute(sql`
      select
        count(*) filter (where received_at > now() - interval '24 hours') as events_24h,
        count(*) filter (where received_at > now() - interval '7 days') as events_7d
      from event where received_at > now() - interval '7 days'`),
    ...STORES.map((store) => storeStats(store.table, store.oldest)),
  ])
  const review = first(reviews)
  const event = first(events)
  return {
    telemetryRetentionDays: limits.telemetryRetentionDays.value,
    errorEventRetentionDays: limits.errorRetentionDays.value,
    databaseBytes: num(first(size).bytes),
    stores,
    activity: {
      reviews24h: num(review.reviews_24h),
      reviews7d: num(review.reviews_7d),
      failed7d: num(review.failed_7d),
      inFlight: num(review.in_flight),
      completedReviews: num(review.completed),
      medianReviewSeconds: known(review.median_seconds),
      events24h: num(event.events_24h),
      events7d: num(event.events_7d),
    },
    reviewer: {
      model: review.model ? String(review.model) : null,
      meteredReviews7d: num(review.metered_7d),
      inputTokens7d: num(review.input_7d),
      outputTokens7d: num(review.output_7d),
      reasoningTokens7d: num(review.reasoning_7d),
      costUsd7d: known(review.cost_7d),
      pricedReviews7d: num(review.priced_7d),
      turnsPerReview7d: known(review.turns_7d),
    },
  }
}
