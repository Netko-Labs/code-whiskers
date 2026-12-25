import { reportError } from '@code-whiskers/observability/server'
import { handleMcpRequest, hasInstanceAccess, resolveApiKey } from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { allowSlowAnswer, apiKeyOf, KEY_UNKNOWN, KEY_WANTED, noAccessResponse } from '../shared'

const unauthorized = (error: string) =>
  Response.json({ error }, { status: 401, headers: { 'www-authenticate': 'Bearer' } })

/** A client that gets anything but a 405 for its GET takes it for a stream and opens it again. */
const postOnly = () =>
  Response.json(
    { error: 'Send a POST: this server opens no stream and keeps no session.' },
    { status: 405, headers: { allow: 'POST' } },
  )

/**
 * The review loop for coding agents (Claude Code: `claude mcp add --transport http`). Keys only,
 * never a browser session; each tool checks the key holder can see the repository it names.
 */
export const mcpRoutes = new Elysia({ name: 'mcp' })
  .post('/mcp', async ({ request, path }) => {
    const key = apiKeyOf(request)
    if (!key) return unauthorized(KEY_WANTED)
    const caller = await resolveApiKey(key)
    if (!caller) return unauthorized(KEY_UNKNOWN)
    if (!(await hasInstanceAccess(caller.userId))) return noAccessResponse()
    allowSlowAnswer(request)
    return handleMcpRequest(request, caller, (error, tool) => {
      reportError(error, { path, userId: caller.userId, tags: { transport: 'mcp', tool } })
    })
  })
  .all('/mcp', postOnly)
