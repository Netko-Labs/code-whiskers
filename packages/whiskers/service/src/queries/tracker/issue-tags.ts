import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { CREDENTIAL_NAME, HIDDEN, PAYMENT_NAME, withoutCredentials } from '../../shared/credentials'
import type { Row } from '../shared/sql'
import { EVENT_PAYLOAD, TAG_SAMPLE_EVENTS, TOP_TAG_KEYS, TOP_TAG_VALUES } from './constants'
import type { TagDistribution } from './types'

/**
 * Tag distributions over the issue's newest events. SDKs send tags as an object or as `[key,
 * value]` pairs; browser, OS and runtime names are read from contexts the way Sentry derives them.
 * The newest are picked first: opened beside the sort, every payload the issue has would be.
 */
export const getIssueTags = async (issueId: string): Promise<TagDistribution[]> => {
  const rows = (await db.execute(sql`
    with newest as (
      select payload from event
      where issue_id = ${issueId}
      order by received_at desc
      limit ${TAG_SAMPLE_EVENTS}
    ), recent as (
      select ${EVENT_PAYLOAD} as p from newest
    ), pairs as (
      select kv.key, kv.value #>> '{}' as value, jsonb_typeof(kv.value) = 'string' as is_text
      from recent, jsonb_each(
        case when jsonb_typeof(p->'tags') = 'object' then p->'tags' else '{}'::jsonb end
      ) kv
      union all
      select pair->>0, pair->>1, jsonb_typeof(pair->1) = 'string'
      from recent, jsonb_array_elements(
        case when jsonb_typeof(p->'tags') = 'array' then p->'tags' else '[]'::jsonb end
      ) pair
      where jsonb_typeof(pair) = 'array'
      union all
      select 'browser', p->'contexts'->'browser'->>'name', true from recent
      union all
      select 'os', p->'contexts'->'os'->>'name', true from recent
      union all
      select 'runtime', p->'contexts'->'runtime'->>'name', true from recent
    ), shown as (
      select key, case
        when (is_text and key ~* ${CREDENTIAL_NAME.source}) or key ~* ${PAYMENT_NAME.source}
        then ${HIDDEN} else value
      end as value
      from pairs
      where key is not null and value is not null and value <> ''
    ), counted as (
      select key, value, count(*)::int as n from shown group by key, value
    ), ranked as (
      select key, value, n,
        row_number() over (partition by key order by n desc, value) as value_rank,
        sum(n) over (partition by key) as key_total
      from counted
    ), top_keys as (
      select key from ranked group by key order by max(key_total) desc, key limit ${TOP_TAG_KEYS}
    )
    select r.key, r.value, r.n from ranked r join top_keys k on k.key = r.key
    where r.value_rank <= ${TOP_TAG_VALUES}
    order by r.key_total desc, r.key, r.value_rank`)) as Row[]

  const byKey = new Map<string, Map<string, number>>()
  for (const row of rows) {
    const key = String(row.key)
    const counts = byKey.get(key) ?? new Map<string, number>()
    const value = withoutCredentials(String(row.value))
    counts.set(value, (counts.get(value) ?? 0) + Number(row.n))
    byKey.set(key, counts)
  }
  return [...byKey].map(([key, counts]) => ({
    key,
    values: [...counts]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count),
  }))
}
