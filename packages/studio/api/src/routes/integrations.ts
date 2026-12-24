import {
  IdParamSchema,
  IntegrationCreateSchema,
  IntegrationUpdateSchema,
} from '@code-whiskers/studio-domain'
import {
  type AddressProblem,
  armRulesAwaitingDestination,
  createIntegration,
  deleteIntegration,
  getIntegrationsForUser,
  testIntegration,
  updateIntegration,
} from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'

const ADDRESS_REFUSALS: Record<AddressProblem, string> = {
  private: 'That webhook host points inside the network. Use a public URL.',
  unresolved: 'That webhook host cannot be found. Check the URL for a typo, or try again.',
}

export const integrationRoutes = new Elysia({ name: 'integrations', prefix: '/integrations' })
  .use(authPlugin)
  // (っ˘ω˘ς) where alerts go — the URL is never read back, only its host
  .get('', { auth: true }, ({ user }) => getIntegrationsForUser(user.id))
  .post('', { auth: true, body: IntegrationCreateSchema }, async ({ body, user, status }) => {
    const created = await createIntegration(user.id, body)
    if (!created) return status(403, 'Forbidden')
    if (typeof created === 'string') return status(422, ADDRESS_REFUSALS[created])
    await armRulesAwaitingDestination(body.installationId)
    return created
  })
  // (・_・ヾ rename it or point it elsewhere; every rule that names it keeps doing so
  .patch(
    '/:id',
    { auth: true, params: IdParamSchema, body: IntegrationUpdateSchema },
    async ({ params, body, user, status }) => {
      const updated = await updateIntegration(user.id, params.id, body)
      if (!updated) return status(404, 'Not found')
      if (typeof updated === 'string') return status(422, ADDRESS_REFUSALS[updated])
      return updated
    },
  )
  .post('/:id/test', { auth: true, params: IdParamSchema }, async ({ params, user, status }) => {
    const result = await testIntegration(user.id, params.id)
    if (!result) return status(404, 'Not found')
    return result
  })
  .delete('/:id', { auth: true, params: IdParamSchema }, async ({ params, user, status }) => {
    if (!(await deleteIntegration(user.id, params.id))) return status(404, 'Not found')
    return { ok: true }
  })
