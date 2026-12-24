import { Link } from '@tanstack/react-router'
import { KeyValue, KeyValueList, Section } from '@/components/shared/page'
import { QUIET_LINK } from '@/components/shared/text-link'
import { shortRelease } from '../../shared/issue-lifecycle'
import { commitUrl, shortSha } from '../../shared/release-ui'
import type { ReleaseSectionProps } from './lib'

/** The code it was built from, and the version it replaced. */
export function ReleaseOrigin({ detail }: ReleaseSectionProps) {
  const { release, repository, previousVersion } = detail
  const sha = detail.commitSha ?? release.commitSha
  if (!repository && !sha && !previousVersion) return null

  return (
    <Section title="Where it came from">
      <KeyValueList>
        {repository && (
          <KeyValue label="Repository">
            <a
              href={`https://github.com/${repository}`}
              target="_blank"
              rel="noreferrer"
              className={QUIET_LINK}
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
                className={QUIET_LINK}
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
              className={QUIET_LINK}
            >
              {shortRelease(previousVersion)}
            </Link>
          </KeyValue>
        )}
      </KeyValueList>
    </Section>
  )
}
