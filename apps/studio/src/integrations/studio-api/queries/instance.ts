import { WhiskersReviewerSchema, WhiskersReviewerTestSchema } from '@code-whiskers/studio-domain'
import { queryOptions } from '@tanstack/react-query'
import { ResponseError } from '@/integrations/observability'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import {
  type InstanceSettingsInput,
  instanceHealthSchema,
  instanceSchema,
  instanceSettingsSchema,
  modelCatalogSchema,
  type ReviewerCredentialInput,
  type ReviewerProvider,
  type ReviewerSettingsUpdate,
  reviewerSettingsRecordSchema,
  studioStorageSchema,
} from '../lib'

export const instanceQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'instance'],
    queryFn: () => fetchStudio('/instance', instanceSchema),
    staleTime: Number.POSITIVE_INFINITY,
  })

export const readInstanceHealth = () => fetchStudio('/instance/health', instanceHealthSchema)

export const instanceHealthQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'instance', 'health'],
    queryFn: readInstanceHealth,
    refetchInterval: 30_000,
  })

/** Fails while the worker is silent, so whoever follows reads that get no answer hears of it. */
export const workerPulseQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'instance', 'pulse'],
    queryFn: async () => {
      const { status } = await readInstanceHealth()
      if (status !== 'ok') throw new ResponseError('whiskers is not answering', 503)
      return status
    },
    retry: false,
  })

export const updateInstanceSettings = (input: InstanceSettingsInput) =>
  fetchStudio('/instance', instanceSettingsSchema, 'PATCH', input)

export const instanceReviewerQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'instance', 'reviewer'],
    queryFn: () => fetchStudio('/instance/reviewer', WhiskersReviewerSchema),
  })

export const testInstanceReviewer = () =>
  fetchStudio('/instance/reviewer/test', WhiskersReviewerTestSchema, 'POST')

export const reviewerSettingsQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'instance', 'reviewer', 'settings'],
    queryFn: () => fetchStudio('/instance/reviewer/settings', reviewerSettingsRecordSchema),
  })

/** models.dev moves slowly; studio caches it for hours, so the browser can hold it too. */
export const reviewerModelsQuery = (provider: ReviewerProvider) =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'instance', 'reviewer', 'models', provider],
    queryFn: () =>
      fetchStudio(`/instance/reviewer/models?provider=${provider}`, modelCatalogSchema),
    staleTime: 60 * 60 * 1000,
  })

export const updateReviewerSettings = (update: ReviewerSettingsUpdate) =>
  fetchStudio('/instance/reviewer/settings', reviewerSettingsRecordSchema, 'PATCH', update)

export const setReviewerCredential = (input: ReviewerCredentialInput) =>
  fetchStudio('/instance/reviewer/credentials', reviewerSettingsRecordSchema, 'PUT', input)

export const studioStorageQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'instance', 'storage'],
    queryFn: () => fetchStudio('/instance/storage', studioStorageSchema),
  })
