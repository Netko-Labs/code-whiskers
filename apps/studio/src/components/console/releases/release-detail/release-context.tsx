import { Link } from '@tanstack/react-router'
import { KeyValue, KeyValueList } from '@/components/shared/page'
import { formatInteger, Sparkline } from '@/components/shared/stats'
import { formatAgo, formatDateTime } from '@/shared/format-date'
import { shortRelease } from '../../shared/issue-lifecycle'
import { commitUrl, shortSha } from '../../shared/release-ui'
import { type ReleaseSectionProps, TEXT_LINK } from './lib'

/** Everything about it that is not a list. */
export function ReleaseContext({ detail }: ReleaseSectionProps) {
  const { release, repository, stats, environments, histogram, previousVersion } = detail
  const sha = detail.commitSha ?? release.commitSha

  return (
    <aside
      aria-label="About this release"
      className="min-w-0 @5xl:sticky @5xl:top-4 @5xl:self-start"
    >
      <KeyValueList>
        {stats.events === 0 ? (
          <KeyValue label="Events">None stored</KeyValue>
        ) : (
          <>
            <KeyValue label="Events" isMono>
              <span className="flex items-center gap-3">
                {formatInteger(stats.events)}
                <Sparkline
                  values={histogram.map((bucket) => bucket.count)}
                  variant="bars"
                  tone="neutral"
                  width={96}
                  height={16}
                  label="By day, for two weeks"
                />
              </span>
            </KeyValue>
            {environments.map((environment) => (
              <KeyValue key={environment.name} label={`in ${environment.name}`} isMono>
                {formatInteger(environment.count)}
              </KeyValue>
            ))}
            <KeyValue label="People affected" isMono={stats.users > 0}>
              {stats.users > 0 ? formatInteger(stats.users) : 'No event names a user'}
            </KeyValue>
            <KeyValue label="Last event" isMono>
              <span title={formatDateTime(release.lastSeen)}>{formatAgo(release.lastSeen)}</span>
            </KeyValue>
          </>
        )}
        {repository && (
          <KeyValue label="Repository" isMono>
            <a
              href={`https://github.com/${repository}`}
              target="_blank"
              rel="noreferrer"
              className={TEXT_LINK}
            >
              {repository}
            </a>
          </KeyValue>
        )}
        {sha && (
          <KeyValue label="Built from" isMono>
            {repository ? (
              <a
                href={commitUrl(repository, sha)}
                target="_blank"
                rel="noreferrer"
                className={TEXT_LINK}
              >
                {shortSha(sha)}
              </a>
            ) : (
              shortSha(sha)
            )}
          </KeyValue>
        )}
        {previousVersion && (
          <KeyValue label="Came after" isMono>
            <Link
              to="/console/releases/$version"
              params={{ version: previousVersion }}
              search={{ project: release.projectId }}
              className={TEXT_LINK}
            >
              {shortRelease(previousVersion)}
            </Link>
          </KeyValue>
        )}
      </KeyValueList>
    </aside>
  )
}
