import { describe, expect, test } from 'bun:test'
import { CHECK_NAME } from '../src/review/constants'
import { asked, github, merge, sha, useStackedGithub } from './support/stacked-github'

useStackedGithub()

describe('auto-merge of a layer', () => {
  const required = (context: string) => ({
    type: 'required_status_checks',
    parameters: { required_status_checks: [{ context }] },
  })

  test('takes those below it along, where the base of the stack waits for our check', async () => {
    github.rules = [required(CHECK_NAME)]
    expect(await merge(107, { isAuto: true })).toEqual({
      isAutoMerge: true,
      method: 'squash',
      note: expect.stringContaining('with every open layer below it'),
    })
    const [mutation] = asked(/^POST \/graphql/)
    expect(mutation?.body.query).toContain('includeStack: true')
    expect(mutation?.body.variables).toMatchObject({ id: 'PR_107', head: sha('c') })
  })

  test('is refused where the base of the stack does not wait for it', async () => {
    github.rules = [required('build')]
    expect(await merge(107, { isAuto: true })).toEqual({
      error: expect.stringMatching(/^main, where the stack goes, does not require the "/),
    })
    expect(asked(/^POST \/graphql/)).toEqual([])
  })

  test('of one that stands alone asks for nothing else', async () => {
    github.isUnstacked = true
    github.rules = [required(CHECK_NAME)]
    expect(await merge(105, { isAuto: true })).toEqual({ isAutoMerge: true, method: 'squash' })
    expect(asked(/^POST \/graphql/)[0]?.body.query).not.toContain('includeStack')
  })
})
