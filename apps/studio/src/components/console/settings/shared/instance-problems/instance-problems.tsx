import { ExternalLink } from '@/components/shared/text-link'
import { SettingsRows, SettingsSection } from '../../../shared/settings-ui'
import { GITHUB_APP_GUIDE_URL } from '../../../shared/worker-words'
import { type InstanceProblemsProps, useInstanceProblems } from './lib'
import { ProblemRow } from './problem-row'

/**
 * Comes first, and only when something is wrong. `about` keeps to what a page is about, and a worker
 * that is away is about every page.
 */
export function InstanceProblems({ about }: InstanceProblemsProps) {
  const { problems, isChecking, recheck } = useInstanceProblems(about)
  if (problems.length === 0) return null

  return (
    <SettingsSection
      title="Needs attention"
      actions={
        problems.some(({ area }) => area === 'github') && (
          <ExternalLink href={GITHUB_APP_GUIDE_URL} className="font-medium text-ui">
            GitHub App guide
          </ExternalLink>
        )
      }
    >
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
