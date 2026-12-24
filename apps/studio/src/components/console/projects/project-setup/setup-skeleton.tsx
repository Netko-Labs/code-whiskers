import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { PageHeaderSkeleton } from '@/components/shared/page'
import { ProjectColumn } from '../shared/project-column'

export function SetupSkeleton() {
  return (
    <ProjectColumn>
      <PageHeaderSkeleton hasLead={false} hasMeta={false} />
      <div aria-hidden className="flex flex-col gap-6 px-gutter pt-2">
        <div className="flex flex-wrap gap-1.5 pt-7">
          {['w-20', 'w-14', 'w-36', 'w-16', 'w-20', 'w-32', 'w-20', 'w-12'].map((width, index) => (
            <Skeleton key={index} className={`h-7 rounded-full ${width}`} />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </ProjectColumn>
  )
}
