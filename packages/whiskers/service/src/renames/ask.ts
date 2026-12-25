import { type GithubRepository, GithubRepositorySchema } from '@code-whiskers/whiskers-domain'
import type { Octokit } from 'octokit'
import { inTime } from '../review'
import { httpStatusOf } from '../shared/errors'
import { FEW_NAMES, NAMES_PER_QUESTION, PAGE_ANSWER_MS } from './constants'
import type { PartialAnswer } from './types'
import { nameOf } from './utils'

function questionAbout(slugs: string[]) {
  const names = slugs.map((_, at) => `$owner${at}: String!, $name${at}: String!`)
  const parts = slugs.map(
    (_, at) => `r${at}: repository(owner: $owner${at}, name: $name${at}) {
      id: databaseId
      name
      owner { login ... on Organization { id: databaseId } ... on User { id: databaseId } }
    }`,
  )
  const variables = slugs.flatMap((slug, at) => {
    const [owner = '', name = ''] = slug.split('/')
    return [
      [`owner${at}`, owner],
      [`name${at}`, name],
    ]
  })
  return {
    query: `query RepositoryNames(${names.join(', ')}) {\n${parts.join('\n')}\n}`,
    variables: Object.fromEntries(variables) as Record<string, string>,
  }
}

async function askForOne(octokit: Octokit, slug: string): Promise<GithubRepository | null> {
  try {
    const { data } = await octokit.request('GET /repos/{owner}/{repo}', nameOf(slug))
    return GithubRepositorySchema.parse(data)
  } catch (error) {
    if (httpStatusOf(error) === 404) return null
    throw error
  }
}

/** Octokit throws where GitHub has no answer for one name, though it answered for the others. */
async function answerTo(octokit: Octokit, slugs: string[]): Promise<PartialAnswer> {
  const { query, variables } = questionAbout(slugs)
  try {
    return { data: await octokit.graphql<Record<string, unknown>>(query, variables) }
  } catch (error) {
    const answer = error as PartialAnswer
    if (!answer.data) throw error
    return answer
  }
}

/**
 * The repositories these names lead to, also from before a rename. Null for one that is not there,
 * which is also what GitHub says of one it does not show to whoever asks; a name it said nothing of
 * is left out. A few are asked for one by one: a GraphQL question stands in line with all that the
 * App writes, of which Octokit sends one a second.
 */
export async function askByName(
  octokit: Octokit,
  slugs: string[],
): Promise<Map<string, GithubRepository | null>> {
  const answers = new Map<string, GithubRepository | null>()
  if (slugs.length <= FEW_NAMES) {
    for (const slug of slugs) answers.set(slug, await askForOne(octokit, slug))
    return answers
  }
  for (let from = 0; from < slugs.length; from += NAMES_PER_QUESTION) {
    const asked = slugs.slice(from, from + NAMES_PER_QUESTION)
    const { data, errors = [] } = await answerTo(octokit, asked)
    const missing = new Set(errors.map(({ type, path }) => type === 'NOT_FOUND' && path?.[0]))
    asked.forEach((slug, at) => {
      const { data: repository } = GithubRepositorySchema.safeParse(data?.[`r${at}`])
      if (repository) answers.set(slug, repository)
      else if (missing.has(`r${at}`)) answers.set(slug, null)
    })
  }
  return answers
}

/**
 * Every repository the App may read in one account, however many pages that takes. Once a page stays
 * out the rest is not waited for: everybody else's names are.
 */
export async function askForAll(octokit: Octokit): Promise<GithubRepository[]> {
  const route = 'GET /installation/repositories'
  const pages = octokit.paginate.iterator(route, { per_page: 100 })[Symbol.asyncIterator]()
  const listed: GithubRepository[] = []
  while (true) {
    const { done, value } = await inTime(pages.next(), PAGE_ANSWER_MS)
    if (done) return listed
    for (const repository of value.data) listed.push(GithubRepositorySchema.parse(repository))
  }
}
