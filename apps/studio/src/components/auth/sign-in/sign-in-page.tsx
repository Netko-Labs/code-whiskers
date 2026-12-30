import { BRAND_NAME, CatExpression } from '@code-whiskers/ui/brand'
import { cn } from '@code-whiskers/ui/lib/utils'
import { useRef } from 'react'
import { QUIET_LINK } from '@/components/shared/text-link'
import { GithubSignIn, useSignIn } from './github-sign-in'
import { REPOSITORY_URL, SIGN_IN_HEADLINE, SIGN_IN_LEAD, type SignInPageProps } from './lib'
import { MouseCrowd } from './mouse-crowd'

/** The only page a stranger sees: what the product does, done by a crowd of mice, and the way in. */
export function SignInPage({ search }: SignInPageProps) {
  const boxRef = useRef<HTMLElement>(null)
  const { isLeaving, failure, continueWithGithub } = useSignIn(search)

  return (
    <div className="light relative min-h-dvh bg-washi font-sans text-foreground">
      {/* Where it stands until the crowd has counted its tiles and puts it on them. */}
      <main
        ref={boxRef}
        className="absolute bottom-0 z-10 flex w-full flex-col bg-background px-6 pt-4 pb-3 sm:top-1/2 sm:right-40 sm:bottom-auto sm:w-120 sm:-translate-y-1/2 sm:px-8 sm:pt-6 sm:pb-4"
      >
        <header className="mb-auto flex items-center justify-between gap-4">
          <span className="flex items-center gap-2.5 font-semibold text-lead">
            <CatExpression size={36} label="" ink="var(--foreground)" paper="var(--background)" />
            {BRAND_NAME}
          </span>
          <a
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            className={cn(QUIET_LINK, 'text-ui')}
          >
            Docs and source
          </a>
        </header>
        <h1 className="m-0 mt-3 font-bold text-display sm:mt-4">
          {SIGN_IN_HEADLINE.map((line) => (
            <span key={line} className="block">
              {line}{' '}
            </span>
          ))}
        </h1>
        <p className="m-0 mt-2.5 mb-3.5 text-pretty text-[15px] text-body leading-6 sm:mt-4 sm:mb-5.5">
          {SIGN_IN_LEAD}
        </p>
        <GithubSignIn
          search={search}
          isLeaving={isLeaving}
          failure={failure}
          onContinue={continueWithGithub}
        />
      </main>
      {/* After the box, because React attaches refs in this order and the crowd needs the box's. */}
      <MouseCrowd boxRef={boxRef} isLeaving={isLeaving} hasFailed={failure !== null} />
    </div>
  )
}
