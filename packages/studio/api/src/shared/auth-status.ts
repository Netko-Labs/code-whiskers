/**
 * The status of an error better-auth threw. It keeps a word in `status` and the number in
 * `statusCode`; Elysia reads `status` alone, and sends a word it does not know as a 200.
 */
export function authStatusOf(error: unknown): number | null {
  if (!(error instanceof Error) || typeof Reflect.get(error, 'status') !== 'string') return null
  const code: unknown = Reflect.get(error, 'statusCode')
  return typeof code === 'number' ? code : null
}
