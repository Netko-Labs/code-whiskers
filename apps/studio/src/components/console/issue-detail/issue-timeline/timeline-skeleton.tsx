import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { LaneFrame } from './lane-frame'

export function TimelineSkeleton() {
  return (
    <div aria-hidden className="flex flex-col [--lane-label:0px] @2xl:[--lane-label:132px]">
      <LaneFrame isTall label={<Skeleton className="h-4 w-20" />}>
        <Skeleton className="absolute inset-x-0 top-4 bottom-3" />
      </LaneFrame>
      <LaneFrame label={<Skeleton className="h-4 w-20" />}>{null}</LaneFrame>
      <div className="h-6" />
    </div>
  )
}
