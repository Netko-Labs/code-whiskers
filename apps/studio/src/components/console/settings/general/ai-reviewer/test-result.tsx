import { StateRing } from '@/components/shared/status'
import { checksOf, type ReviewerTestResultProps } from './lib'

export function TestResult({ result }: ReviewerTestResultProps) {
  return (
    <ul
      aria-label="Test result"
      className="m-0 flex animate-enter-up list-none flex-col gap-1.5 border-rule-soft border-b p-0 py-3"
    >
      {checksOf(result).map((check) => (
        <li key={check.role} className="flex items-start gap-2 text-ui">
          <StateRing
            state={check.isOk ? 'closed' : 'broken'}
            tone={check.isOk ? 'resolved' : 'error'}
            className="mt-0.5"
          />
          <span className="min-w-0 break-words">
            <span className="font-medium">{check.role}</span>{' '}
            <span className="text-muted-foreground">{check.text}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
