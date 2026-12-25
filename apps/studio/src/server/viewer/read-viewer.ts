import { createLogger } from '@code-whiskers/logger'
import { app, signInOriginFor } from '@code-whiskers/studio-api'
import { getRequest, setResponseHeader } from '@tanstack/react-start/server'
import type { ViewerSeed } from '@/integrations/auth'
import { viewerSchema } from '@/integrations/studio-api'

const logger = createLogger('viewer')

/**
 * Asks studio's own `/api/me` in process for whoever requested this document. A failure is
 * `unknown`, never `signed-out`: the browser then asks for itself.
 */
export async function readViewer(): Promise<ViewerSeed> {
  const request = getRequest()
  try {
    const response = await app.handle(
      new Request(new URL('/api/me', request.url), {
        headers: { cookie: request.headers.get('cookie') ?? '' },
      }),
    )
    const cookies = response.headers.getSetCookie()
    if (cookies.length > 0) setResponseHeader('set-cookie', cookies)
    if (response.status === 401) {
      return { status: 'signed-out', signInAt: signInOriginFor(request.url) }
    }
    if (!response.ok) return { status: 'unknown' }
    const viewer = viewerSchema.parse(await response.json())
    // The document now says who asked for it.
    setResponseHeader('cache-control', 'private, no-cache')
    return { status: 'signed-in', viewer }
  } catch (error) {
    logger.error({ err: error }, 'viewer unread')
    return { status: 'unknown' }
  }
}
