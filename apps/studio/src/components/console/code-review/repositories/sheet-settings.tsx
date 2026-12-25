import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Switch } from '@code-whiskers/ui/components/switch'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { SettingRow } from '@/components/shared/page'
import { DocsPaths } from './docs-paths'
import { DocsPathsForm } from './docs-paths-form'
import { SHEET_ROW, type SheetSettingsProps, useDocsPathsEditor } from './lib'

/** The same three settings, each with what comes of it. */
export function SheetSettings({ entry, onChange }: SheetSettingsProps) {
  const { repository, slug, lastReview } = entry
  const { isWatched, isDocsOnlySkipped, isAgentMergeAllowed } = repository
  const isDocsSkipped = isWatched && isDocsOnlySkipped
  const editor = useDocsPathsEditor(isDocsSkipped)

  return (
    <>
      <SettingRow
        label="Review pull requests"
        description="Every push is read until the pull request is ready to merge."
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
      {isDocsSkipped && (
        <div className="flex flex-col gap-3 border-rule-soft border-b py-3">
          <span className="flex items-center justify-between gap-4 text-ui">
            <span className="shrink-0">What counts as docs</span>
            <DocsPaths repository={repository} editor={editor} />
          </span>
          {editor.isEditing && (
            <DocsPathsForm
              repository={repository}
              onChange={onChange}
              onClose={editor.close}
              isLabelHidden
            />
          )}
        </div>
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
