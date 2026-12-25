import {
  AlertFiringsQuerySchema,
  AlertPreviewSchema,
  AlertRuleCreateSchema,
  AlertRuleUpdateSchema,
  IdParamSchema,
} from '@code-whiskers/studio-domain'
import {
  createAlertRule,
  deleteAlertRule,
  getAlertFiringsForUser,
  getAlertRuleForUser,
  getAlertRulesForUser,
  previewAlertRule,
  resendAlertFiring,
  updateAlertRule,
  WhiskersRefusal,
} from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'

const REFUSAL = {
  foreign_project: {
    code: 422,
    words: 'a chosen project is gone, or belongs to another organization. Choose again.',
  },
  worker_away: { code: 503, words: 'Whiskers is not answering, so the projects were not checked.' },
} as const

export const alertRoutes = new Elysia({ name: 'alerts', prefix: '/alerts' })
  .use(authPlugin)
  // (ﾟДﾟ;) WHEN → IF → THEN, evaluated by whiskers, delivered by studio
  .get('', { auth: true }, ({ user }) => getAlertRulesForUser(user.id))
  .post('', { auth: true, body: AlertRuleCreateSchema }, async ({ body, user, status }) => {
    const created = await createAlertRule(user.id, body)
    if (typeof created !== 'string') return created
    if (created === 'missing') return status(403, 'Forbidden')
    return status(REFUSAL[created].code, REFUSAL[created].words)
  })
  // (・∀・) what fired, where it went, newest first
  .get('/firings', { auth: true, query: AlertFiringsQuerySchema }, ({ user, query }) =>
    getAlertFiringsForUser(user.id, query),
  )
  // ヽ(・∀・)ﾉ send it again, to whoever its rule tells today and has not got it yet
  .post(
    '/firings/:id/resend',
    { auth: true, params: IdParamSchema },
    async ({ params, user, status }) => {
      const outcome = await resendAlertFiring(user.id, params.id)
      if (outcome === 'missing') return status(404, 'Not found')
      if (outcome === 'no_destination') {
        return status(422, 'its rule has no destination left. Choose one there first.')
      }
      if (outcome === 'delivered') return status(409, 'everyone it goes to already has it.')
      return { ok: true }
    },
  )
  // (￣～￣) how often a draft would have fired over the last 7 days
  .post('/preview', { auth: true, body: AlertPreviewSchema }, async ({ body, user, status }) => {
    const result = await previewAlertRule(user.id, body)
    if (result === 'forbidden') return status(403, 'Forbidden')
    if (result === 'unavailable') return status(503, 'Whiskers is not answering')
    if (result instanceof WhiskersRefusal) return status(422, result.reason)
    return result
  })
  .get('/:id', { auth: true, params: IdParamSchema }, async ({ params, user, status }) => {
    return (await getAlertRuleForUser(user.id, params.id)) ?? status(404, 'Not found')
  })
  .patch(
    '/:id',
    { auth: true, params: IdParamSchema, body: AlertRuleUpdateSchema },
    async ({ params, body, user, status }) => {
      const outcome = await updateAlertRule(user.id, params.id, body)
      if (outcome === 'done') return { ok: true }
      if (outcome === 'missing') return status(404, 'Not found')
      return status(REFUSAL[outcome].code, REFUSAL[outcome].words)
    },
  )
  .delete('/:id', { auth: true, params: IdParamSchema }, async ({ params, user, status }) => {
    if (!(await deleteAlertRule(user.id, params.id))) return status(404, 'Not found')
    return { ok: true }
  })
