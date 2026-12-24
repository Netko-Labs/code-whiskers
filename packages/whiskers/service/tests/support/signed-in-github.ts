/** Octokit pages by the address a response says it came from, which one made by hand has not. */
export const respond = (url: URL, body: object, status = 200): Response =>
  Object.defineProperty(Response.json(body, { status }), 'url', { value: url.href })

const SIGN_IN = { token: 'installed', expires_at: '2099-01-01T00:00:00Z', permissions: {} }

/** What Octokit asks first where the environment holds GitHub App credentials. */
export function signInAnswer(url: URL): Response | null {
  if (url.pathname.endsWith('/installation')) return respond(url, { id: 1 })
  if (url.pathname.endsWith('/access_tokens')) return respond(url, SIGN_IN, 201)
  return null
}
