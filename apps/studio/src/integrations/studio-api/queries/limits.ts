import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import { type Limits, limitsRecordSchema } from '../lib'

export const limitsQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'instance', 'limits'],
    queryFn: () => fetchStudio('/instance/limits', limitsRecordSchema),
  })

export const updateLimits = (limits: Limits) =>
  fetchStudio('/instance/limits', limitsRecordSchema, 'PATCH', limits)
