import { describe, expect, test } from 'bun:test'
import * as path from 'node:path'
import { getAppDir } from '../src/utils/apps'
import { loadEnvFile } from '../src/utils/shell'
import { localDatabase } from './local-database'

describe.each(['studio', 'whiskers'])('%s runs from its sample env', (app) => {
  const { created, wanted, withoutHealthcheck } = localDatabase(getAppDir(app))

  test('against the database its compose file creates', () => {
    expect(created).toEqual(wanted)
  })

  // `docker:up` returns once these pass; without one the first migration races the database
  test('and says when that database is ready', () => {
    expect(withoutHealthcheck).toEqual([])
  })
})

test('the samples let studio and whiskers talk to each other', () => {
  const tokenOf = (app: string) =>
    loadEnvFile(path.join(getAppDir(app), 'sample.env')).INTERNAL_TOKEN

  expect(tokenOf('studio')).toBeTruthy()
  expect(tokenOf('studio')).toBe(tokenOf('whiskers'))
})
