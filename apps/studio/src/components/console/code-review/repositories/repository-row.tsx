import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import {
  DataRow,
  DataRowChevron,
  DataRowDetail,
  DataRowTitle,
  ROW_CONTROL,
  ROW_LINK,
} from '@/components/shared/data-list'
import { DocsPaths } from './docs-paths'
import { DocsPathsForm } from './docs-paths-form'
import { LastReview } from './last-review'
import {
  COLUMN,
  placeWords,
  type RepositoryRowProps,
  SETTING_WORDS,
  settingWords,
  UNDER_DOCS,
  useDocsPathsEditor,
} from './lib'
import { SettingSwitch } from './setting-switch'

/** Wide, its settings stand beside it, each in words; narrow, the row opens them. */
export function RepositoryRow({ entry, isReviewPending, onChange, onOpen }: RepositoryRowProps) {
  const { repository, slug, lastReview } = entry
  const { name, isWatched, isDocsOnlySkipped, isAgentMergeAllowed } = repository
  const { reviews, docs, merging } = SETTING_WORDS
  const editor = useDocsPathsEditor(isWatched && isDocsOnlySkipped)

  return (
    <DataRow
      density="auto"
      className="items-center"
      detail={
        editor.isEditing && (
          <DataRowDetail className="@max-4xl/list:hidden">
            <div className={UNDER_DOCS}>
              <DocsPathsForm repository={repository} onChange={onChange} onClose={editor.close} />
            </div>
          </DataRowDetail>
        )
      }
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <Link
          to="/console/pull-requests"
          search={{ scope: slug }}
          title={`The pull requests of ${slug}`}
          className={cn(ROW_LINK, '@max-4xl/list:hidden truncate font-medium')}
        >
          {name}
        </Link>
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          className={cn(ROW_LINK, '@min-4xl/list:hidden min-w-0 text-left')}
        >
          <DataRowTitle className="block">{name}</DataRowTitle>
        </button>
        <span className="@max-4xl/list:hidden truncate text-2xs text-muted-foreground">
          {placeWords(repository)}
        </span>
        <span className="@min-4xl/list:hidden text-pretty text-2xs text-muted-foreground">
          {settingWords(repository)}
        </span>
      </span>
      <span className={COLUMN.review}>
        <LastReview lastReview={lastReview} isPending={isReviewPending} />
      </span>
      <span className={cn(COLUMN.reviews, 'flex self-stretch')}>
        <SettingSwitch
          label={`Review the pull requests of ${name}`}
          words={isWatched ? reviews.on : reviews.off}
          isOn={isWatched}
          onSwitch={(isOn) => void onChange(repository, { isWatched: isOn })}
        />
      </span>
      <span className={cn(COLUMN.docs, 'flex items-center gap-3 self-stretch')}>
        {isWatched && (
          <>
            <SettingSwitch
              label={`Skip docs-only pushes to ${name}`}
              words={isDocsOnlySkipped ? docs.on : docs.off}
              isOn={isDocsOnlySkipped}
              onSwitch={(isOn) => void onChange(repository, { isDocsOnlySkipped: isOn })}
            />
            {isDocsOnlySkipped && (
              <DocsPaths repository={repository} editor={editor} className={ROW_CONTROL} />
            )}
          </>
        )}
      </span>
      <span className={cn(COLUMN.merging, 'flex self-stretch')}>
        <SettingSwitch
          label={`Let agents merge in ${name}`}
          words={isAgentMergeAllowed ? merging.on : merging.off}
          isOn={isAgentMergeAllowed}
          onSwitch={(isOn) => void onChange(repository, { isAgentMergeAllowed: isOn })}
        />
      </span>
      <span className="@min-4xl/list:hidden">
        <DataRowChevron isOpen={false} />
      </span>
    </DataRow>
  )
}
