import { BRAND_NAME } from '@code-whiskers/ui/brand'
import { cn } from '@code-whiskers/ui/lib/utils'
import { QUIET_LINK } from '@/components/shared/text-link'
import { GithubSignIn } from './github-sign-in'
import {
  REPOSITORY_URL,
  SIGN_IN_AFTER,
  SIGN_IN_COPYRIGHT,
  SIGN_IN_HEADLINE,
  SIGN_IN_LEAD,
  type SignInPageProps,
} from './lib'
import { SignInLoop } from './sign-in-loop'

/** The only page a stranger sees: what the product does, in one picture, and the way in. */
export function SignInPage({ search }: SignInPageProps) {
  return (
    <div className="dark min-h-dvh bg-ink font-sans text-ink-text">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1360px] flex-col px-5 md:px-10">
        <header className="flex h-16 shrink-0 items-center font-semibold text-sm tracking-tight">
          {BRAND_NAME}
        </header>
        <main className="grid flex-1 content-center gap-12 py-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-center lg:gap-16">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <h1 className="m-0 text-balance font-bold text-display max-sm:text-heading">
                {SIGN_IN_HEADLINE}
              </h1>
              <p className="m-0 text-pretty text-[15px] text-ink-muted leading-6">{SIGN_IN_LEAD}</p>
              <p className="m-0 text-pretty text-[15px] text-ink-muted leading-6">
                {SIGN_IN_AFTER}
              </p>
            </div>
            <GithubSignIn search={search} />
          </div>
          <SignInLoop />
        </main>
        <footer className="flex h-16 shrink-0 items-center justify-between text-ink-muted text-xs">
          <span>{SIGN_IN_COPYRIGHT}</span>
          <a
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            className={cn(QUIET_LINK, 'hover:text-ink-text')}
          >
            Docs and source on GitHub
          </a>
        </footer>
      </div>
    </div>
  )
}
