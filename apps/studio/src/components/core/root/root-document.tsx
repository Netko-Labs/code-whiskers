import { ThemeProvider } from '@code-whiskers/ui/components/theme'
import { HeadContent, Scripts } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import * as TanstackQuery from '@/integrations/tanstack-query'
import type { RootDocumentProps } from './lib'

// Devtools are Solid-based and must never reach the SSR bundle: dev-only lazy import.
const RootDevtools = import.meta.env.DEV
  ? lazy(() => import('./root-devtools').then((m) => ({ default: m.RootDevtools })))
  : null

export function RootDocument({ children }: RootDocumentProps) {
  const rqContext = TanstackQuery.getContext()

  return (
    <TanstackQuery.Provider {...rqContext}>
      {/* next-themes writes the class before paint; the mismatch it causes is expected.
          A browser that translates swaps the text nodes React holds, and the next change throws. */}
      <html lang="en" translate="no" suppressHydrationWarning>
        <head>
          <meta name="google" content="notranslate" />
          <HeadContent />
        </head>
        <body>
          <ThemeProvider defaultTheme="system">
            {children}
            {RootDevtools && (
              <Suspense>
                <RootDevtools />
              </Suspense>
            )}
          </ThemeProvider>
          <Scripts />
        </body>
      </html>
    </TanstackQuery.Provider>
  )
}
