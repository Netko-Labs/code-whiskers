import { ResponseError } from '@/integrations/observability'

/** Only a 404 means gone; every other failure is the read's, not the project's. */
export const isGone = (error: unknown): boolean =>
  error instanceof ResponseError && error.status === 404
