import { expect, test } from 'bun:test'
import { readSources } from '@/shared/read-sources'

const ASKS_THE_WORKER = /\b(ask|fetch|post|send)Whiskers\b/
/** A refusal, and the name of a type parameter. */
const NO_ANSWERS = ['WhiskersRefusalSchema', 'AnswerSchema']

const schemasIn = (text: string): string[] => text.match(/\b\w+Schema\b/g) ?? []

test.each([
  ['whiskers.ts', 'integrations/whiskers/queries'],
  ['internal.ts', '../../../packages/studio/service/src'],
])('contract/%s holds every schema the worker is read with', async (contract, folder) => {
  const [list] = await readSources('../contract', { files: contract })
  const held = new Set([...NO_ANSWERS, ...schemasIn(list?.text ?? '')])
  const readers = (await readSources(folder)).filter(({ text }) => ASKS_THE_WORKER.test(text))
  const read = readers.flatMap(({ text }) => schemasIn(text))
  expect(read.length).toBeGreaterThan(10)
  expect(read.filter((schema) => !held.has(schema))).toEqual([])
})
