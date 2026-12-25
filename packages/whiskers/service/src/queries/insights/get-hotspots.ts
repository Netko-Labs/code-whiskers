import { knownOwners, ownersOf } from './code-owners'
import { listedFindings, raisedOnce } from './raised-findings'
import type { Hotspot, ListedFinding } from './types'
import { directoryOf } from './utils'

const repositoryOf = ({ owner, repo }: ListedFinding) => `${owner}/${repo}`

const placeOf = (finding: ListedFinding) =>
  `${repositoryOf(finding)}\u0000${directoryOf(finding.file)}`

const countOf = (findings: ListedFinding[], severity: ListedFinding['severity']) =>
  findings.filter((finding) => finding.severity === severity).length

/** By what held a merge, a critical finding before a high one; then by how many, and how lately. */
const byWeight = (a: Hotspot, b: Hotspot) =>
  b.critical + b.high - (a.critical + a.high) ||
  b.critical - a.critical ||
  b.findings - a.findings ||
  b.lastSeen.getTime() - a.lastSeen.getTime()

/** Where findings concentrate: how many each directory drew lately, and from how many pull requests. */
export const getHotspots = async (): Promise<Hotspot[]> => {
  const places = [...Map.groupBy(raisedOnce(await listedFindings()), placeOf).values()]
  return places
    .flatMap((findings) => {
      const [first] = findings
      if (!first) return []
      const repository = repositoryOf(first)
      const directory = directoryOf(first.file)
      const rules = knownOwners(repository)
      return {
        repository,
        directory,
        owners: rules ? ownersOf(`${directory}/_`, rules) : [],
        isOwnerKnown: rules !== null,
        findings: findings.length,
        critical: countOf(findings, 'critical'),
        high: countOf(findings, 'high'),
        medium: countOf(findings, 'medium'),
        low: countOf(findings, 'low'),
        pullRequests: new Set(findings.map(({ prNumber }) => prNumber)).size,
        lastSeen: new Date(Math.max(...findings.map(({ reviewedAt }) => reviewedAt.getTime()))),
      }
    })
    .sort(byWeight)
}
