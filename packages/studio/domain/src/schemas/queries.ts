import { z } from 'zod'

const MAX_PARAMS_CHARS = 4_000

const NameSchema = z.string().trim().min(1).max(80)
const InstallationSchema = z.coerce.number().int().positive().nullable()
const ParamsSchema = z
  .record(z.string().max(40), z.unknown())
  .refine((params) => JSON.stringify(params).length <= MAX_PARAMS_CHARS, 'view too large')

const hasTeamWhenShared = (view: { isShared?: boolean; installationId?: number | null }) =>
  !view.isShared || Boolean(view.installationId)
const NO_TEAM = 'pick the organization to share it with'

export const SavedQueryCreateSchema = z
  .object({
    name: NameSchema,
    section: z.enum(['live-logs', 'traces', 'issues']),
    tab: z.coerce.number().int().min(0).max(10).default(0),
    query: z.string().trim().max(200).nullable().default(null),
    service: z.string().trim().max(200).nullable().default(null),
    params: ParamsSchema.default({}),
    isShared: z.boolean().default(false),
    installationId: InstallationSchema.default(null),
  })
  .refine(hasTeamWhenShared, NO_TEAM)
export type SavedQueryCreate = z.infer<typeof SavedQueryCreateSchema>

export const SavedQueryUpdateSchema = z
  .object({
    name: NameSchema.optional(),
    params: ParamsSchema.optional(),
    isShared: z.boolean().optional(),
    installationId: InstallationSchema.optional(),
  })
  .refine((patch) => Object.values(patch).some((value) => value !== undefined), 'nothing to change')
  .refine(hasTeamWhenShared, NO_TEAM)
export type SavedQueryUpdate = z.infer<typeof SavedQueryUpdateSchema>
