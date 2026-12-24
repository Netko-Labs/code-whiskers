import { z } from 'zod'

const InstallationIdSchema = z.number().int().positive()

/** The ids a member let in: one row of `setting`, so one lock covers every change to it. */
export const ApprovedInstallationsSchema = z.array(InstallationIdSchema)

/** An installation as one of GitHub's webhooks described it to the worker. */
export const InstallationSeenSchema = z.object({
  installationId: InstallationIdSchema,
  account: z.object({
    id: z.number().int().positive(),
    login: z.string().min(1),
    avatarUrl: z.string().nullable(),
    type: z.enum(['User', 'Organization']),
  }),
  installedBy: z.string().min(1).nullable(),
})
export type InstallationSeen = z.infer<typeof InstallationSeenSchema>

export const InstallationRemovedSchema = z.object({ installationId: InstallationIdSchema })

/** False ignores a waiting installation, and takes back an approved one. */
export const InstallationDecisionSchema = z.object({ isApproved: z.boolean() })
