import { logger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { isNotFound, isRedirect } from '@tanstack/react-router'
import { createMiddleware, createStart } from '@tanstack/react-start'

const isControlFlow = (error: unknown) => isRedirect(error) || isNotFound(error)

// Server routes and throws that escape SSR; Elysia's /api/* answers its own errors and reports them
// in its error hook. Forwarded and tunnel paths are dropped in beforeSend.
const errorReportMiddleware = createMiddleware().server(async ({ next, request }) => {
  try {
    return await next()
  } catch (error) {
    // Whoever closes a tab ends its requests. TanStack Start throws that too, past any answer given
    // here, and h3 prints it.
    if (isControlFlow(error) || request.signal.aborted) throw error
    const { method, url } = request
    const path = new URL(url).pathname
    logger.error({ method, path, err: error }, '✗ failed')
    reportError(error, { path, tags: { method, transport: 'server-route' } })
    // Thrown on, h3 prints it whole: a stack for whoever develops, a failed query's values in a log.
    if (import.meta.env.DEV) throw error
    // Bun names a text's type only as it sends it: copied before that, a browser saves it as a file.
    const headers = { 'content-type': 'text/plain; charset=utf-8' }
    return new Response('Internal Server Error', { status: 500, headers })
  }
})

const serverFnErrorMiddleware = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  try {
    return await next()
  } catch (error) {
    if (!isControlFlow(error)) reportError(error, { tags: { transport: 'server-fn' } })
    throw error
  }
})

/**
 * ✧･ﾟ: *✧･ﾟ:* REQUEST LOGGER MIDDLEWARE *:･ﾟ✧*:･ﾟ✧
 *
 * Because even server logs deserve to be cute (◕‿◕✿). Without /api, where Elysia logs what fails,
 * and without the doors that anybody can knock on all day long: what is turned away there is said
 * once a minute, by the worker or by the proxy.
 */
const requestLoggerMiddleware = createMiddleware().server(async ({ next, request }) => {
  const url = new URL(request.url)
  const path = url.pathname

  if (/^\/(api|otlp|webhooks)/.test(path)) return next()

  const startTime = Date.now()
  const { method } = request

  // Query values can be credentials (OAuth codes, share tokens): log the keys only ✨
  const queryKeys = [...url.searchParams.keys()]
  logger.info({ method, path, queryKeys: queryKeys.length ? queryKeys : undefined }, '→ incoming')

  const nextResponse = await next()
  const duration = Date.now() - startTime
  const status = nextResponse.response.status

  logger.info({ method, path, status, duration }, '← completed')

  return nextResponse
})

export const startInstance = createStart(() => ({
  requestMiddleware: [errorReportMiddleware, requestLoggerMiddleware],
  functionMiddleware: [serverFnErrorMiddleware],
}))
