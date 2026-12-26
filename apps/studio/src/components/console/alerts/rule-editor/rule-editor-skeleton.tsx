import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Section } from '@/components/shared/page'
import { TRIGGER_GROUPS } from '../shared/rule-copy'
import { EditorStep } from './editor-step'
import { EDITOR_GRID, type RuleEditorSkeletonProps } from './lib'
import { PreviewSkeleton } from './rule-preview'

/**
 * The editor's own frame and words, so a rule lands in its place instead of moving the page. Most
 * sentences take two lines, a new one's a single one, and on a phone one more.
 */
export function RuleEditorSkeleton({ isNew }: RuleEditorSkeletonProps) {
  return (
    <div aria-hidden>
      <div className="flex w-full max-w-[1200px] flex-col gap-3 px-gutter pt-6 pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-7 items-center">
            <Skeleton className="size-5 rounded-full" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-5 w-full max-w-[36rem]" />
            <Skeleton className={cn('h-5 w-4/5 max-w-[24rem]', isNew && 'sm:hidden')} />
            {!isNew && (
              <>
                <Skeleton className="h-5 w-3/5 sm:hidden" />
                <Skeleton className="h-3 w-48" />
              </>
            )}
          </span>
        </div>
        {!isNew && <Skeleton className="h-control-sm w-32 rounded-lg sm:hidden" />}
      </div>
      <div className={EDITOR_GRID}>
        <div className="flex min-w-0 flex-col [&>section:first-child]:pt-0">
          <EditorStep label="When">
            {TRIGGER_GROUPS.map((group) => (
              <div key={group.label} className="flex flex-col">
                {group.triggers.map((trigger) => (
                  <span key={trigger} className="flex items-start gap-3 py-1.5">
                    <Skeleton
                      className={cn(
                        'mt-0.5 size-4',
                        group.isCombinable ? 'rounded-[4px]' : 'rounded-full',
                      )}
                    />
                    <span className="flex flex-col">
                      <span className="flex h-5 items-center">
                        <Skeleton className="h-3.5 w-40" />
                      </span>
                      <span className="flex h-4 items-center sm:hidden">
                        <Skeleton className="h-2.5 w-56" />
                      </span>
                    </span>
                  </span>
                ))}
              </div>
            ))}
          </EditorStep>
          <EditorStep label="Only if">
            <Skeleton className="mt-0.5 h-control-sm w-40 rounded-lg" />
            <div className="grid gap-4 sm:grid-cols-3">
              {['environment', 'level', 'release'].map((filter) => (
                <span key={filter} className="flex flex-col gap-2">
                  <span className="flex h-5 items-center">
                    <Skeleton className="h-3 w-16" />
                  </span>
                  <Skeleton className="h-control w-full" />
                </span>
              ))}
            </div>
          </EditorStep>
        </div>
        <Section title="The last 7 days" className="@max-5xl:py-6 @5xl:pt-0.5">
          <PreviewSkeleton />
        </Section>
      </div>
    </div>
  )
}
