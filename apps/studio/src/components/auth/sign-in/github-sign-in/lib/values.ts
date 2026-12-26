export const SIGN_IN_GITHUB = 'Continue with GitHub'
export const SIGN_IN_LEAVING = 'Opening GitHub…'
export const SIGN_IN_HINT =
  'Signing in reads your GitHub profile and email, and whether you belong to an account connected here.'
export const SIGN_IN_ENDED = 'Your session ended. Sign in to go on where you were.'
export const SIGN_IN_AS_OTHER = 'You are signed out. GitHub will ask which account to use.'

export const GITHUB_ACCOUNT_PICKER = { prompt: 'select_account' }

export const SIGN_IN_NOT_STARTED = 'Signing in did not start. Try again in a moment.'
export const SIGN_IN_NOT_SET_UP =
  'Signing in with GitHub is not set up on this server. Whoever runs it sets GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.'
export const SIGN_IN_CANCELLED = 'You cancelled on GitHub. Nothing was changed.'
export const SIGN_IN_EXPIRED = 'That attempt took too long or was already used. Start again.'
export const SIGN_IN_FAILED = 'GitHub did not finish signing you in. Try again in a moment.'

export const EXPIRED_SIGN_IN_CODES = new Set([
  'state_mismatch',
  'state_not_found',
  'state_invalid',
  'state_security_mismatch',
  'state_generation_error',
  'please_restart_the_process',
  'invalid_code',
  'no_code',
])
