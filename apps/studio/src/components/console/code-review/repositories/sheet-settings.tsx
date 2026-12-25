import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Switch } from '@code-whiskers/ui/components/switch'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { SettingRow } from '@/components/shared/page'
import { SHEET_ROW, type SheetSettingsProps } from './lib'
import { SheetPaths } from './sheet-paths'

/** The same settings, each with what comes of it. */
export function SheetSettings({ entry, onChange }: SheetSettingsProps) {
  const { repository, slug, lastReview } = entry
  const { isWatched, isDocsOnlySkipped, isAgentMergeAllowed } = repository

  return (
    <>
      <SettingRow
        label="Review pull requests"
        description={
          isWatched
            ? 'Every push is read until the pull request is ready to merge.'
            : 'No push is read. A check that a branch requires passes, and stays so after you resume until somebody asks for a review or pushes again.'
        }
        htmlFor="sheet-reviews"
        className={SHEET_ROW}
      >
        <Switch
          id="sheet-reviews"
          checked={isWatched}
          onCheckedChange={(isOn) => void onChange(repository, { isWatched: isOn })}
        />
      </SettingRow>
      {isWatched && (
        <SettingRow
          label="Skip docs-only pushes"
          description="A push that only changes docs keeps the verdict of the one before."
          htmlFor="sheet-docs"
          className={SHEET_ROW}
        >
          <Switch
            id="sheet-docs"
            checked={isDocsOnlySkipped}
            onCheckedChange={(isOn) => void onChange(repository, { isDocsOnlySkipped: isOn })}
          />
        </SettingRow>
      )}
      {isWatched && isDocsOnlySkipped && (
        <SheetPaths list="docsPaths" repository={repository} onChange={onChange} />
      )}
      {isWatched && (
        <SheetPaths list="unreviewedPaths" repository={repository} onChange={onChange} />
      )}
      <SettingRow
        label="Let agents merge"
        description="A coding agent may merge once Whiskers calls it ready and GitHub’s own rules are met."
        htmlFor="sheet-merging"
        className={SHEET_ROW}
      >
        <Switch
          id="sheet-merging"
          checked={isAgentMergeAllowed}
          onCheckedChange={(isOn) => void onChange(repository, { isAgentMergeAllowed: isOn })}
        />
      </SettingRow>
      <span className="flex flex-wrap gap-2 pt-4">
        <Link
          to="/console/pull-requests"
          search={{ scope: slug }}
          className={cn(buttonVariants({ size: 'sm', variant: 'outline' }))}
        >
          Its pull requests
        </Link>
        {lastReview && (
          <Link
            to="/console/reviews/$reviewId"
            params={{ reviewId: lastReview.id }}
            className={cn(buttonVariants({ size: 'sm', variant: 'outline' }))}
          >
            Last review, <span className="font-mono">#{lastReview.prNumber}</span>
          </Link>
        )}
      </span>
    </>
  )
}
