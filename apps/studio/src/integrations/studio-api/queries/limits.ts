import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import { type LimitsUpdate, limitsRecordSchema } from '../lib'

export const limitsQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'instance', 'limits'],
    queryFn: () => fetchStudio('/instance/limits', limitsRecordSchema),
  })

export const updateLimits = (update: LimitsUpdate) =>
  fetchStudio('/instance/limits', limitsRecordSchema, 'PATCH', update)
