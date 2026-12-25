import {
  IdParamSchema,
  MemoryNoteCreateSchema,
  MemoryNoteUpdateSchema,
} from '@code-whiskers/studio-domain'
import {
  createMemoryNote,
  deleteMemoryNote,
  getMemoryActivity,
  getMemoryForUser,
  realtimeBus,
  undoMemoryActivity,
  updateMemoryNote,
} from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'

const changed = () => realtimeBus.publish(['memory'])

const NO_ACCESS = { message: 'you have no access to that organization or repository' }
const OUT_OF_REACH = { message: 'it is gone, or you have no access to it' }
const NOT_UNDONE = {
  missing: OUT_OF_REACH,
  'already-undone': { message: 'that change was already taken back' },
  'note-gone': { message: 'the note was deleted since' },
  'repository-gone': { message: 'its repository is not connected any more' },
}

export const memoryRoutes = new Elysia({ name: 'memory', prefix: '/memory' })
  .use(authPlugin)
  // (｀・ω・´) what the reviewer knows about the team's code
  .get('', { auth: true }, ({ user }) => getMemoryForUser(user.id))
  .post('', { auth: true, body: MemoryNoteCreateSchema }, async ({ body, user, status }) => {
    const created = await createMemoryNote(user.id, body)
    if (!created) return status(403, NO_ACCESS)
    changed()
    return created
  })
  .patch(
    '/:id',
    { auth: true, params: IdParamSchema, body: MemoryNoteUpdateSchema },
    async ({ params, body, user, status }) => {
      const change = await updateMemoryNote(user.id, params.id, body)
      if (!change) return status(403, OUT_OF_REACH)
      changed()
      return { ok: true, ...change }
    },
  )
  .delete('/:id', { auth: true, params: IdParamSchema }, async ({ params, user, status }) => {
    const change = await deleteMemoryNote(user.id, params.id)
    if (!change) return status(403, OUT_OF_REACH)
    changed()
    return { ok: true, ...change }
  })
  // (ㆆ_ㆆ) every change, human or learned, so any of it can be undone
  .get('/activity', { auth: true }, ({ user }) => getMemoryActivity(user.id))
  .post(
    '/activity/:id/undo',
    { auth: true, params: IdParamSchema },
    async ({ params, user, status }) => {
      const { outcome, findings } = await undoMemoryActivity(user.id, params.id)
      if (outcome !== 'done') {
        return status(outcome === 'missing' ? 404 : 409, NOT_UNDONE[outcome])
      }
      changed()
      return { ok: true, findings }
    },
  )
