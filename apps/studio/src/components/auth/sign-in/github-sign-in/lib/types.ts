import type { SignInSearch } from '../../../shared/return-path'

export type GithubSignInProps = {
  search: SignInSearch
  onContinue: () => void
} & Pick<SignInState, 'isLeaving' | 'failure'>

export type SignInRequest = {
  provider: 'github'
  callbackURL: string
  errorCallbackURL: string
  additionalParams?: Record<string, string>
}

export type SignInState = {
  /** On the way to GitHub: the page is about to be replaced. */
  isLeaving: boolean
  failure: string | null
  continueWithGithub: () => void
}
