import { useMatches } from '@tanstack/react-router'
import { ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { isTitledByTopbar } from '../console-topbar'

/**
 * In the place of a page that threw; what is around it still works. Trying again is a full load: a
 * deploy may have taken the files this tab knows, and the same data would only throw again.
 */
export function PageFailed() {
  const isTitled = useMatches({ select: (matches) => isTitledByTopbar(matches.at(-1)?.pathname) })

  return (
    <Page>
      <ErrorState
        isPageTitle={!isTitled}
        title="This page broke"
        description="Something on it could not be drawn. The rest of the console still works."
        onRetry={() => window.location.reload()}
      />
    </Page>
  )
}
