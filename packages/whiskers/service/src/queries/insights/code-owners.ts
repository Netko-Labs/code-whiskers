import { createLogger } from '@code-whiskers/logger'
import { announce } from '../../realtime'
import { fetchFileAtRef } from '../../review/github'
import type { HttpFailure } from '../../review/types'
import { CODEOWNERS_KEPT_MS, CODEOWNERS_PATHS, CODEOWNERS_RETRY_MS } from './constants'
import type { KnownOwners, OwnerRule } from './types'

const logger = createLogger('whiskers-codeowners')
const cache = new Map<string, KnownOwners>()
const asking = new Set<string>()

export function parseCodeOwners(text: string): OwnerRule[] {
  return text
    .split('\n')
    .map((line) => line.replace(/#.*$/, '').trim())
    .filter(Boolean)
    .map((line) => {
      const [pattern = '', ...owners] = line.split(/\s+/)
      return { pattern, owners }
    })
    .filter((rule) => rule.pattern)
}

/** CODEOWNERS patterns follow .gitignore: unanchored names match at any depth, a trailing / is a directory. */
function globsFor(pattern: string): string[] {
  if (pattern === '*') return ['**']
  const isAnchored = pattern.startsWith('/') || pattern.slice(0, -1).includes('/')
  const body = pattern.replace(/^\//, '').replace(/\/$/, '')
  const base = isAnchored ? body : `**/${body}`
  return [base, `${base}/**`]
}

/** GitHub's rule: the last matching line wins. */
export function ownersOf(path: string, rules: OwnerRule[]): string[] {
  let owners: string[] = []
  for (const rule of rules) {
    if (globsFor(rule.pattern).some((glob) => new Bun.Glob(glob).match(path))) owners = rule.owners
  }
  return owners
}

/** The first CODEOWNERS file GitHub knows, or no rules at all. Throws while it does not say. */
async function readCodeOwners(repository: string): Promise<OwnerRule[]> {
  const [owner = '', repo = ''] = repository.split('/')
  for (const path of CODEOWNERS_PATHS) {
    try {
      return parseCodeOwners(await fetchFileAtRef({ owner, repo }, path, 'HEAD'))
    } catch (error) {
      if ((error as HttpFailure | null)?.status !== 404) throw error
    }
  }
  logger.info({ repository }, 'no CODEOWNERS')
  return []
}

async function learnOwners(repository: string): Promise<void> {
  if (asking.has(repository)) return
  asking.add(repository)
  const before = cache.get(repository)?.rules ?? null
  try {
    const rules = await readCodeOwners(repository)
    cache.set(repository, { rules, askAgainAt: Date.now() + CODEOWNERS_KEPT_MS })
    if (JSON.stringify(rules) !== JSON.stringify(before)) announce('reviews')
  } catch (error) {
    cache.set(repository, { rules: before, askAgainAt: Date.now() + CODEOWNERS_RETRY_MS })
    logger.warn({ repository, err: String(error) }, 'CODEOWNERS not read')
  } finally {
    asking.delete(repository)
  }
}

/**
 * Who owns what in a repository, as far as we have heard: null until GitHub has said it once. It is
 * asked behind the reader's back, because with its quota used up an answer can take an hour, and
 * open consoles are told when there is one.
 */
export function knownOwners(repository: string): OwnerRule[] | null {
  const known = cache.get(repository)
  if (!known || Date.now() >= known.askAgainAt) void learnOwners(repository)
  return known?.rules ?? null
}
