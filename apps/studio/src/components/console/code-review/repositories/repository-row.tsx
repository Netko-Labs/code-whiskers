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
import { LastReview } from './last-review'
import {
  COLUMN,
  NARROW_ONLY,
  placeWords,
  type RepositoryRowProps,
  SETTING_WORDS,
  settingWords,
  UNDER_PATHS,
  usePathListEditor,
  WIDE_ONLY,
} from './lib'
import { PathList } from './path-list'
import { PathListForm } from './path-list-form'
import { SettingSwitch } from './setting-switch'

/** Wide, its settings stand beside it, each in words; narrow, the row opens them. */
export function RepositoryRow({ entry, isReviewPending, onChange, onOpen }: RepositoryRowProps) {
  const { repository, slug, lastReview } = entry
  const { name, isWatched, isDocsOnlySkipped, isAgentMergeAllowed } = repository
  const { reviews, docs, merging } = SETTING_WORDS
  const docsEditor = usePathListEditor(isWatched && isDocsOnlySkipped)
  const unreviewedEditor = usePathListEditor(isWatched)
  const editing = { repository, onChange }

  return (
    <DataRow
      density="auto"
      className="items-center"
      detail={
        (docsEditor.isEditing || unreviewedEditor.isEditing) && (
          <DataRowDetail className={WIDE_ONLY}>
            <div className={UNDER_PATHS}>
              {docsEditor.isEditing && (
                <PathListForm {...editing} list="docsPaths" onClose={docsEditor.close} />
              )}
              {unreviewedEditor.isEditing && (
                <PathListForm
                  {...editing}
                  list="unreviewedPaths"
                  onClose={unreviewedEditor.close}
                />
              )}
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
          className={cn(ROW_LINK, WIDE_ONLY, 'truncate font-medium')}
        >
          {name}
        </Link>
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          className={cn(ROW_LINK, NARROW_ONLY, 'min-w-0 text-left')}
        >
          <DataRowTitle className="block">{name}</DataRowTitle>
        </button>
        <span className={cn(WIDE_ONLY, 'truncate text-2xs text-muted-foreground')}>
          {placeWords(repository)}
        </span>
        <span className={cn(NARROW_ONLY, 'text-pretty text-2xs text-muted-foreground')}>
          {settingWords(repository)}
        </span>
      </span>
      <span className={cn(COLUMN.review, 'flex items-center')}>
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
              <PathList
                list="docsPaths"
                repository={repository}
                editor={docsEditor}
                className={ROW_CONTROL}
              />
            )}
          </>
        )}
      </span>
      <span className={cn(COLUMN.unreviewed, 'flex items-center self-stretch')}>
        {isWatched && (
          <PathList
            list="unreviewedPaths"
            repository={repository}
            editor={unreviewedEditor}
            className={ROW_CONTROL}
          />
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
      <span className={NARROW_ONLY}>
        <DataRowChevron isOpen={false} />
      </span>
    </DataRow>
  )
}
