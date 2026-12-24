import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { PageBody, PageHeaderSkeleton, SectionSkeleton } from '@/components/shared/page'
import { FieldsSkeleton } from '../../shared/settings-ui'
import { ProjectColumn } from '../shared/project-column'

const SIGNAL_WIDTHS = ['w-44', 'w-36', 'w-40'] as const

export function ProjectSkeleton() {
  return (
    <ProjectColumn>
      <PageHeaderSkeleton />
      <PageBody className="gap-12 pt-2">
        <SectionSkeleton>
          <div className="flex flex-col divide-y divide-rule-soft border-rule-soft border-t">
            {SIGNAL_WIDTHS.map((width) => (
              <div key={width} className="flex h-11 items-center gap-3">
                <Skeleton className="size-4 rounded-full" />
                <Skeleton className={`h-3.5 ${width}`} />
              </div>
            ))}
          </div>
        </SectionSkeleton>
        <SectionSkeleton>
          <Skeleton className="h-20 w-full rounded-xl" />
        </SectionSkeleton>
        <SectionSkeleton>
          <div className="border-rule-soft border-t">
            <FieldsSkeleton rows={2} />
          </div>
        </SectionSkeleton>
      </PageBody>
    </ProjectColumn>
  )
}
