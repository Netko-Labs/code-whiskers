import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { readMention } from '../src/mentions'
import { fakeGithub, httpError } from './support/github'

const PERMISSION = 'GET /repos/{owner}/{repo}/collaborators/{username}/permission'
const ONE_COMMENT = 'GET /repos/{owner}/{repo}/pulls/comments/{comment_id}'
const PR = { owner: 'acme', repo: 'shop', prNumber: 41 }
const REPLY = { id: 7, in_reply_to_id: 3, path: 'a.ts', body: '@code-whiskers why?' }

let github: ReturnType<typeof fakeGithub>
let answer: () => object

beforeEach(() => {
  answer = () => ({ permission: 'read' })
  github = fakeGithub({
    [PERMISSION]: () => answer(),
    [ONE_COMMENT]: { id: 3, path: 'a.ts', line: 4, body: 'Look here', user: { login: 'ben' } },
  })
})
afterEach(() => mock.restore())

/** Each login once: what GitHub said of somebody is remembered for a while. */
const mention = (login: string, association: string) =>
  readMention(PR, { by: { login, association }, body: REPLY.body, comment: REPLY })

/** The answer Octokit throws once the hour's quota is used up: a 403, as for who may not ask. */
const quotaSpent = () =>
  Object.assign(httpError(403, 'API rate limit exceeded'), {
    response: { headers: { 'x-ratelimit-remaining': '0' } },
  })

describe('who may command the reviewer', () => {
  test.each(['OWNER', 'MEMBER', 'COLLABORATOR'])(
    'an %s, whom GitHub vouches for in the event itself',
    async (association) => {
      const request = await mention('ana', association)
      expect(request).toMatchObject({ author: 'ana', thread: { id: 3, path: 'a.ts', line: 4 } })
      expect(github.to(PERMISSION)).toEqual([])
    },
  )

  test('a private member, whom GitHub calls a contributor, by their write access', async () => {
    answer = () => ({ permission: 'write' })
    expect(await mention('private-member', 'CONTRIBUTOR')).toMatchObject({
      author: 'private-member',
    })
    expect(await mention('private-member', 'NONE')).not.toBeNull()
    expect(github.to(PERMISSION)).toHaveLength(1)
  })

  test('not somebody who only reads, for whom nothing else is looked up', async () => {
    expect(await mention('passer-by', 'NONE')).toBeNull()
    answer = () => {
      throw httpError(404)
    }
    expect(await mention('stranger', 'FIRST_TIMER')).toBeNull()
    expect(github.to(ONE_COMMENT)).toEqual([])
  })

  test.each([
    ['is down', () => httpError(502)],
    ['has no quota left', quotaSpent],
  ])('is not decided while GitHub %s, so that the event comes again', async (_, failure) => {
    answer = () => {
      throw failure()
    }
    const login = `asked-while-${failure().message}`.replaceAll(' ', '-')
    await expect(mention(login, 'CONTRIBUTOR')).rejects.toThrow()
    answer = () => ({ permission: 'admin' })
    expect(await mention(login, 'CONTRIBUTOR')).not.toBeNull()
  })
})
