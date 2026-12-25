import { ExternalLink } from '@/components/shared/text-link'
import { useIsRevealed } from '../../../shared/reveal'
import { SettingsRows, SettingsSection } from '../../../shared/settings-ui'
import { GITHUB_APP_GUIDE_URL } from '../../../shared/worker-words'
import { type InstanceProblemsProps, useInstanceProblems } from './lib'
import { ProblemRow } from './problem-row'

/**
 * Comes before the rest of a page, and only when something is wrong; the rest waits until that is
 * known, or it would move down under its reader. `about` keeps to what a page is about, and a worker
 * that is away is about every page.
 */
export function InstanceProblems({ about, skeleton, children }: InstanceProblemsProps) {
  const { problems, isKnown, isChecking, recheck } = useInstanceProblems(about)
  const isRevealed = useIsRevealed(!isKnown)
  if (!isRevealed) return skeleton

  return (
    <>
      {problems.length > 0 && (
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
      )}
      {children}
    </>
  )
}
