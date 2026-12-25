import { BRAND_NAME } from '@code-whiskers/ui/brand'
import type { StandaloneFrameProps } from './lib'

/** A page without the console around it: the same canvas and panel, none of the navigation. */
export function StandaloneFrame({ viewer, children }: StandaloneFrameProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas p-2 font-sans text-foreground max-md:p-0">
      <main className="flex flex-1 flex-col rounded-xl border border-border bg-background shadow-panel max-md:rounded-none max-md:border-0 max-md:shadow-none">
        <header className="flex h-topbar shrink-0 items-center justify-between gap-4 border-border border-b px-gutter text-ui">
          <span className="font-semibold">{BRAND_NAME}</span>
          {viewer && (
            <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
              <span className="truncate">
                {viewer.githubLogin ? `@${viewer.githubLogin}` : viewer.name}
              </span>
              {viewer.image && (
                <img
                  src={viewer.image}
                  alt=""
                  className="size-6 shrink-0 rounded-full border border-border object-cover"
                />
              )}
            </span>
          )}
        </header>
        <div className="flex flex-1 flex-col justify-center px-gutter py-12">
          <div className="mx-auto flex w-full max-w-[600px] flex-col gap-8">{children}</div>
        </div>
      </main>
    </div>
  )
}
