/** What a script or a coding agent sends in place of a session. */
export function apiKeyOf(request: Request): string | null {
  return request.headers.get('authorization')?.match(/^Bearer (cw_\S+)$/)?.[1] ?? null
}
