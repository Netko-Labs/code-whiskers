import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { endSession } from '@/integrations/auth'
import { instanceQuery } from '@/integrations/studio-api'
import { returnTo, signInUrl } from '../../shared/return-path'
import type { WaysInProps } from '../lib'
import { CopyLinkButton } from './copy-link-button'
import { WayIn } from './way-in'

/**
 * What someone without access can do, nearest first. Before GitHub has answered only leaving is
 * offered: they may well have access.
 */
export function WaysIn({ isRefused }: WaysInProps) {
  const { data: instance } = useQuery({ ...instanceQuery(), enabled: isRefused })
  const router = useRouter()
  const leaving = useMutation({
    mutationFn: () => {
      const here = returnTo(router.state.location.href)
      return endSession(signInUrl({ ...here, account: 'other' }))
    },
  })

  return (
    <ul className="m-0 flex list-none flex-col divide-y divide-rule-soft border-border border-y p-0">
      {isRefused && (
        <>
          <WayIn
            title="Ask a member to let you in"
            description="They approve your installation in Settings → GitHub, or give you access to a repository in a connected account."
          >
            <CopyLinkButton />
          </WayIn>
          {instance?.githubApp.installUrl && (
            <WayIn
              title="Install the App where you work"
              description="On your account or your organization. A member still approves it afterwards."
            >
              <a
                href={instance.githubApp.installUrl}
                className={cn(buttonVariants({ size: 'sm', variant: 'outline' }))}
              >
                Install the App
              </a>
            </WayIn>
          )}
        </>
      )}
      <WayIn
        title="Use another GitHub account"
        description={leaving.error?.message ?? 'If a different one belongs here.'}
      >
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={leaving.isPending}
          onClick={() => leaving.mutate()}
        >
          Sign out
        </Button>
      </WayIn>
    </ul>
  )
}
