import {
  ApprovedInstallationsSchema,
  installationRequest,
  organization,
  setting,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { APPROVED_INSTALLATIONS_KEY } from './constants'
import type { InstallationStanding } from './types'

/** What the worker asks before it acts on one of GitHub's webhooks. */
export const getInstallationStanding = async (
  installationId: number,
): Promise<InstallationStanding> => {
  const [[list], [connected], [request]] = await Promise.all([
    db
      .select({ value: setting.value })
      .from(setting)
      .where(eq(setting.key, APPROVED_INSTALLATIONS_KEY)),
    db
      .select({ installationId: organization.installationId })
      .from(organization)
      .where(eq(organization.installationId, installationId)),
    db
      .select({ installationId: installationRequest.installationId })
      .from(installationRequest)
      .where(eq(installationRequest.installationId, installationId)),
  ])
  const isApproved = list
    ? ApprovedInstallationsSchema.parse(list.value).includes(installationId)
    : !!connected
  return { isApproved, isKnown: isApproved || !!request }
}
