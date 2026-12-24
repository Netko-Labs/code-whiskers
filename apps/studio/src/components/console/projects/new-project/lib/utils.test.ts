import { expect, test } from 'bun:test'
import type { NewProjectSearchInput } from './types'
import { parseNewProjectSearch } from './utils'

const parse = (search: Record<string, unknown>) =>
  parseNewProjectSearch(search as NewProjectSearchInput)

test('an address of the old setup still names its project and platform', () => {
  expect(parse({ project: 3, step: 'install', platform: 'react' })).toEqual({
    project: '3',
    platform: 'react',
  })
  expect(parse({ platform: 'cobol' })).toEqual({ project: undefined, platform: undefined })
})
