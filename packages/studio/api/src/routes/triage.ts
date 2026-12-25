import {
  IssueDeleteRequestSchema,
  IssueLifecycleRequestSchema,
  RecentTriageActivityQuerySchema,
  TriageAssignSchema,
  TriageCommentSchema,
  TriageDecisionSchema,
  TriageItemSchema,
} from '@code-whiskers/studio-domain'
import {
  addTriageComment,
  assignTriageItem,
  authorizeTriageScope,
  deleteIssue,
  getRecentTriageActivity,
  getTriageActivity,
  getTriageComments,
  getTriageForUser,
  realtimeBus,
  recordTriageDecision,
  setIssueLifecycle,
} from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'
import { allowSlowAnswer } from '../shared'

export const triageRoutes = new Elysia({ name: 'triage', prefix: '/triage' })
  .use(authPlugin)
  // (•̀ᴗ•́) every decision the user can see — the console hydrates from this
  .get('', { auth: true }, ({ user }) => getTriageForUser(user.id))
  // (•̀ᴗ•́) a human's call on something whiskers said — survives the reload
  .post('', { auth: true, body: TriageDecisionSchema }, async ({ body, user, status }) => {
    const isRecorded = await recordTriageDecision(user.id, body)
    if (!isRecorded) return status(403, 'Forbidden')
    // The note of whoever ignored a finding on GitHub comes and goes with it.
    if (body.itemKind === 'finding') realtimeBus.publish(['memory'])
    return { ok: true }
  })
  // (ﾉ◕ヮ◕)ﾉ resolve, archive or reopen a selection of issues; whiskers mirrors it
  .post(
    '/issues/lifecycle',
    { auth: true, body: IssueLifecycleRequestSchema },
    async ({ body, user, status }) => {
      const result = await setIssueLifecycle(user.id, body)
      if (!result) return status(403, 'Forbidden')
      realtimeBus.publish(['issues', 'triage'])
      return result
    },
  )
  // (︶︹︺) an issue goes for good, with everything about it; a large one takes whiskers seconds
  .post(
    '/issues/delete',
    { auth: true, body: IssueDeleteRequestSchema },
    async ({ body, request, user, status }) => {
      allowSlowAnswer(request)
      const outcome = await deleteIssue(user.id, body)
      if (outcome === 'forbidden') return status(403, 'Forbidden')
      if (outcome === 'away') {
        return status(424, 'Whiskers is not answering. Try again in a moment.')
      }
      return { isGone: outcome === 'gone' }
    },
  )
  // (ง •̀_•́)ง hand it (or a selection) to a teammate, or take it back
  .post('/assign', { auth: true, body: TriageAssignSchema }, async ({ body, user, status }) => {
    const isAssigned = await assignTriageItem(user.id, body)
    return isAssigned ? { ok: true } : status(403, 'Forbidden')
  })
  // Asked only by an inbox opened before 25 December 2026; the console reads `/activity` since.
  .get('/comments', { auth: true, query: TriageItemSchema }, async ({ query, user, status }) => {
    const authorized = await authorizeTriageScope(user.id, query.scope)
    if (!authorized) return status(403, 'Forbidden')
    return getTriageComments({ ...query, scope: authorized.scope })
  })
  // (｡･ω･｡) what happened to one item, comments in place, oldest first
  .get('/activity', { auth: true, query: TriageItemSchema }, async ({ query, user, status }) => {
    const authorized = await authorizeTriageScope(user.id, query.scope)
    if (!authorized) return status(403, 'Forbidden')
    return getTriageActivity({ ...query, scope: authorized.scope })
  })
  // (｡･ω･｡) what just happened anywhere the user can see — the overview's feed
  .get(
    '/activity/recent',
    { auth: true, query: RecentTriageActivityQuerySchema },
    ({ query, user }) => getRecentTriageActivity(user.id, query.limit),
  )
  .post('/comments', { auth: true, body: TriageCommentSchema }, async ({ body, user, status }) => {
    const created = await addTriageComment(user.id, body)
    return created ?? status(403, 'Forbidden')
  })
