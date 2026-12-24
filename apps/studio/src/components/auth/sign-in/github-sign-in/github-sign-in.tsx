import { Button } from '@code-whiskers/ui/components/button'
import { IconBrandGithub } from '@tabler/icons-react'
import { StateRing } from '@/components/shared/status'
import {
  type GithubSignInProps,
  SIGN_IN_AS_OTHER,
  SIGN_IN_GITHUB,
  SIGN_IN_HINT,
  SIGN_IN_LEAVING,
  useSignIn,
} from './lib'

export function GithubSignIn({ search }: GithubSignInProps) {
  const { isLeaving, failure, continueWithGithub } = useSignIn(search)

  return (
    <div className="flex w-full flex-col gap-3 sm:max-w-[340px]">
      <Button
        type="button"
        onClick={continueWithGithub}
        disabled={isLeaving}
        className="h-11 w-full gap-2 bg-ink-text text-[15px] text-ink hover:bg-ink-text/90"
      >
        <IconBrandGithub className="size-4.5" stroke={1.75} aria-hidden="true" />
        {isLeaving ? SIGN_IN_LEAVING : SIGN_IN_GITHUB}
      </Button>
      <p role="status" className="m-0 min-h-10 text-pretty text-ink-muted text-ui">
        {failure ? (
          <span className="flex animate-enter gap-2 text-balance text-ink-text">
            <StateRing state="broken" tone="warning" className="mt-0.5" />
            {failure}
          </span>
        ) : search.account ? (
          SIGN_IN_AS_OTHER
        ) : (
          SIGN_IN_HINT
        )}
      </p>
    </div>
  )
}
