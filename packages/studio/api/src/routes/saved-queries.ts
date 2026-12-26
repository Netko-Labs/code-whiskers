import {
  IdParamSchema,
  SavedQueryCreateSchema,
  SavedQueryUpdateSchema,
} from '@code-whiskers/studio-domain'
import {
  createSavedQuery,
  deleteSavedQuery,
  getSavedQueries,
  updateSavedQuery,
} from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'

const NO_TEAM = { message: 'pick the organization to share it with' }
const NOT_A_MEMBER = { message: 'you are not a member of the organization it is shared with' }
const GONE = { message: 'it is not there any more' }

export const savedQueryRoutes = new Elysia({ name: 'saved-queries', prefix: '/saved-queries' })
  .use(authPlugin)
  // (￣▽￣)b views worth coming back to, their own and the team's
  .get('', { auth: true }, ({ user }) => getSavedQueries(user.id))
  .post('', { member: true, body: SavedQueryCreateSchema }, async ({ body, user, status }) => {
    const created = await createSavedQuery(user.id, body)
    return created ?? status(403, NOT_A_MEMBER)
  })
  .patch(
    '/:id',
    { auth: true, params: IdParamSchema, body: SavedQueryUpdateSchema },
    async ({ params, body, user, status }) => {
      const outcome = await updateSavedQuery(user.id, params.id, body)
      if (outcome === 'missing') return status(404, GONE)
      if (outcome === 'no-team') return status(422, NO_TEAM)
      if (outcome === 'not-a-member') return status(403, NOT_A_MEMBER)
      return { ok: true }
    },
  )
  .delete('/:id', { auth: true, params: IdParamSchema }, async ({ params, user, status }) => {
    if (!(await deleteSavedQuery(user.id, params.id))) return status(404, GONE)
    return { ok: true }
  })
