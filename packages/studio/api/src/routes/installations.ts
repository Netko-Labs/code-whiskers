import { InstallationDecisionSchema, InstallationIdParamSchema } from '@code-whiskers/studio-domain'
import { decideAndWelcome, getInstallations } from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'

export const installationRoutes = new Elysia({ name: 'installations', prefix: '/installations' })
  .use(authPlugin)
  // (=^･ω･^=) every installation this instance has heard of: let in, waiting, ignored
  .get('', { member: true }, ({ user }) => getInstallations(user.id))
  // (｀・ω・´) let one in, ignore one that waits, take an approval back
  .patch(
    '/:id',
    { member: true, params: InstallationIdParamSchema, body: InstallationDecisionSchema },
    async ({ params, body, user, status }) => {
      const decision = await decideAndWelcome(user.id, params.id, body.isApproved)
      if (decision === 'unknown') return status(404, 'Not found')
      if (decision === 'no-standing') {
        return status(409, {
          message:
            'It is your only way in. Someone in another approved installation has to do this.',
        })
      }
      return { ok: true }
    },
  )
