import { Button } from '@code-whiskers/ui/components/button'
import { IconBrandGithub } from '@tabler/icons-react'
import { StateRing } from '@/components/shared/status'
import { captionOf, type GithubSignInProps, SIGN_IN_GITHUB, SIGN_IN_LEAVING } from './lib'

export function GithubSignIn({ search, isLeaving, failure, onContinue }: GithubSignInProps) {
  return (
    <div className="flex w-full flex-col gap-3">
      <Button
        type="button"
        onClick={onContinue}
        disabled={isLeaving}
        className="h-13 w-full gap-2.5 rounded-[10px] text-base font-semibold"
      >
        <IconBrandGithub className="size-4.5" stroke={1.75} aria-hidden="true" />
        {isLeaving ? SIGN_IN_LEAVING : SIGN_IN_GITHUB}
      </Button>
      <p role="status" className="m-0 min-h-10 text-pretty text-muted-foreground text-ui">
        {failure ? (
          <span className="flex animate-enter gap-2 text-balance text-foreground">
            <StateRing state="broken" tone="warning" className="mt-0.5" />
            {failure}
          </span>
        ) : (
          captionOf(search)
        )}
      </p>
    </div>
  )
}
