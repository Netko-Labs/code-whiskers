import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { LANES } from '../lib'
import { LaneFrame } from './lane-frame'

export function TimelineSkeleton() {
  return (
    <div aria-hidden className="flex flex-col">
      {LANES.map((lane) => (
        <LaneFrame
          key={lane}
          isTall={lane === 'errors'}
          label={<Skeleton className="mb-1 h-4 w-20 md:mb-0" />}
        >
          {lane === 'errors' && <Skeleton className="absolute inset-x-0 top-4 bottom-3" />}
        </LaneFrame>
      ))}
      <div className="h-6" />
    </div>
  )
}
