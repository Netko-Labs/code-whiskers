import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { PageBody, PageHeaderSkeleton, PanelSkeleton } from '@/components/shared/page'
import { ProjectColumn } from '../shared/project-column'

export function ProjectSkeleton() {
  return (
    <ProjectColumn>
      <PageHeaderSkeleton />
      <PageBody className="gap-8 pt-2">
        {['w-24', 'w-32', 'w-36'].map((width) => (
          <div key={width} aria-hidden className="flex flex-col gap-3">
            <Skeleton className={`h-4 ${width}`} />
            <PanelSkeleton rows={3} />
          </div>
        ))}
      </PageBody>
    </ProjectColumn>
  )
}
