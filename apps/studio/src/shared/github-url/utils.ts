/** `owner/name`, as GitHub writes it: a review calls the second half `repo`. */
export function slugOf(
  repository: { owner: string; repo: string } | { owner: string; name: string },
): string {
  return `${repository.owner}/${'repo' in repository ? repository.repo : repository.name}`
}

export function shortSha(sha: string): string {
  return sha.slice(0, 7)
}

export function pullRequestUrl(slug: string, prNumber: number): string {
  return `https://github.com/${slug}/pull/${prNumber}`
}

export function commitUrl(slug: string, sha: string): string {
  return `https://github.com/${slug}/commit/${sha}`
}

/** `encodeURI` leaves `#` and `?` as they are, and either would end the path: `src/C#/app.cs`. */
export function pathInUrl(path: string): string {
  return encodeURI(path).replace(/[#?]/g, encodeURIComponent)
}

export function blobUrl(slug: string, sha: string, file: string, line?: number | null): string {
  const anchor = line ? `#L${line}` : ''
  return `https://github.com/${slug}/blob/${sha}/${pathInUrl(file)}${anchor}`
}
