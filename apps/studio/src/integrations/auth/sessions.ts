import { z } from 'zod'
import { fetchStudio } from '@/integrations/studio-api'

/** Every session of this person but the one that asks. An API key is not a session. */
export const endOtherSessions = () =>
  fetchStudio('/auth/revoke-other-sessions', z.object({ status: z.literal(true) }), 'POST', {})
