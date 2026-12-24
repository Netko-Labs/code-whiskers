import { getMembers } from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'

export const memberRoutes = new Elysia({ name: 'members' })
  .use(authPlugin)
  // (ﾉ◕ヮ◕)ﾉ everyone an approved installation lets in
  .get('/members', { member: true }, () => getMembers())
