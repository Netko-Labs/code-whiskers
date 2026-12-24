import type { z } from 'zod'
import type { installationSchema } from '../schemas'

export type Installation = z.infer<typeof installationSchema>
export type InstallationStatus = Installation['status']
