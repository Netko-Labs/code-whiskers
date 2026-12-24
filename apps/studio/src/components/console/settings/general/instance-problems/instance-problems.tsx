import { SettingsRows, SettingsSection } from '../../../shared/settings-ui'
import { useInstanceProblems } from './lib'
import { ProblemRow } from './problem-row'

/** Comes first, and only when something is wrong. */
export function InstanceProblems() {
  const { problems, isChecking, recheck } = useInstanceProblems()
  if (problems.length === 0) return null

  return (
    <SettingsSection title="Needs attention">
      <SettingsRows label="Needs attention">
        {problems.map((problem) => (
          <ProblemRow
            key={problem.id}
            problem={problem}
            isChecking={isChecking}
            onRecheck={recheck}
          />
        ))}
      </SettingsRows>
    </SettingsSection>
  )
}
