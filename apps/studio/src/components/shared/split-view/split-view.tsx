import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@code-whiskers/ui/components/resizable'
import { useIsMobile } from '@code-whiskers/ui/hooks/use-mobile'
import { cn } from '@code-whiskers/ui/lib/utils'
import type { SplitViewProps } from './lib'
import { SplitCover } from './split-cover'

/**
 * List + detail. The list panel keeps its identity when the detail opens, so scroll survives. A
 * phone shows one at a time, the detail with a way back.
 */
export function SplitView({
  list,
  detail,
  onBack,
  backLabel,
  backActions,
  listDefaultSize = '42%',
  listMinSize = 280,
  detailMinSize = 360,
  className,
}: SplitViewProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <SplitCover
        list={list}
        detail={detail}
        onBack={onBack}
        backLabel={backLabel}
        backActions={backActions}
        className={className}
      />
    )
  }

  return (
    // The server knows no window: until the page is alive, a narrow one shows the list alone.
    <ResizablePanelGroup
      orientation="horizontal"
      className={cn(
        'min-h-0 flex-1 max-md:*:first:basis-full! max-md:*:not-first:hidden!',
        className,
      )}
    >
      <ResizablePanel
        id="split-list"
        defaultSize={detail ? listDefaultSize : '100%'}
        minSize={listMinSize}
        className="flex min-w-0 flex-col"
      >
        {list}
      </ResizablePanel>
      {detail && (
        <>
          <ResizableHandle className="transition-colors duration-fast hover:bg-ring/60 focus-visible:bg-ring" />
          <ResizablePanel
            id="split-detail"
            minSize={detailMinSize}
            className="flex min-w-0 animate-enter-right flex-col"
          >
            {detail}
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  )
}
