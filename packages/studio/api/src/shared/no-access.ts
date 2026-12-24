/**
 * For a caller studio knows whom no approved installation includes. Unlike a 401, signing in again
 * changes nothing: GitHub or a member of this instance has to.
 */
export const NO_ACCESS = {
  error: 'No installation approved on this CodeWhiskers includes your GitHub account',
  reason: 'no-instance-access',
} as const

export const noAccessResponse = () => Response.json(NO_ACCESS, { status: 403 })
