import { useId } from 'react'
import { SaysWhy } from '@/components/shared/empty-state'
import { CodeText } from '@/components/shared/prose'
import { StateRing } from '@/components/shared/status'
import type { ProblemRowProps } from './lib'
import { ProblemButton } from './problem-button'

export function ProblemRow({ problem, isChecking, onRecheck }: ProblemRowProps) {
  const titleId = useId()
  return (
    <li className="flex animate-enter flex-wrap items-center gap-x-6 gap-y-2.5 border-rule-soft border-b py-3 last:border-b-0">
      <div className="flex min-w-0 flex-1 basis-72 gap-2.5">
        <StateRing state={problem.state} tone={problem.tone} className="mt-0.5" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span id={titleId} className="font-medium text-ui">
            {problem.id === 'worker' ? <SaysWhy>{problem.title}</SaysWhy> : problem.title}
          </span>
          <p className="m-0 text-pretty text-muted-foreground text-ui">
            <CodeText>{problem.detail}</CodeText>
          </p>
        </div>
      </div>
      {problem.action && (
        <div className="shrink-0 max-sm:pl-6.5">
          <ProblemButton
            action={problem.action}
            describedBy={titleId}
            isChecking={isChecking}
            onRecheck={onRecheck}
          />
        </div>
      )}
    </li>
  )
}
