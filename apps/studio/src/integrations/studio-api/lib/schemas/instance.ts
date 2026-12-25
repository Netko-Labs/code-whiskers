import {
  CatalogModelSchema,
  ReviewerCredentialNameSchema,
  ReviewerSettingsSchema,
} from '@code-whiskers/studio-domain'
import { z } from 'zod'

export const instanceSettingsSchema = z.object({
  name: z.string(),
  updatedAt: z.coerce.date().nullable().default(null),
})

export const instanceSchema = instanceSettingsSchema.extend({
  baseUrl: z.string().default(''),
  release: z.string().default(''),
  environment: z.string().default(''),
  githubApp: z.object({ slug: z.string(), url: z.string(), installUrl: z.string() }),
})

export const reviewerSettingsRecordSchema = z.object({
  settings: ReviewerSettingsSchema,
  credentials: z.array(
    z.object({
      name: ReviewerCredentialNameSchema,
      isSet: z.boolean(),
      isReadable: z.boolean().default(true),
      updatedAt: z.coerce.date().nullable(),
    }),
  ),
  updatedAt: z.coerce.date().nullable(),
})

export const modelCatalogSchema = z.object({ models: z.array(CatalogModelSchema) })

export const instanceHealthSchema = z.object({
  status: z.enum(['ok', 'degraded', 'refused', 'unreachable']),
  latencyMs: z.number().nullable(),
  checkedAt: z.coerce.date(),
  release: z.string().nullable(),
})

export const studioStorageSchema = z.object({
  databaseBytes: z.number(),
  stores: z.array(
    z.object({
      table: z.string(),
      bytes: z.number(),
      rows: z.number(),
      oldest: z.coerce.date().nullable(),
    }),
  ),
})
