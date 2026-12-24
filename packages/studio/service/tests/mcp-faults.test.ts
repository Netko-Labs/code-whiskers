import { beforeEach, expect, spyOn, test } from 'bun:test'
import { db } from '@code-whiskers/studio-repository'
import { callTool, LOOP_KEY, listTools, seedCheckout } from './shared/mcp-client'

const EVERY_ARGUMENT = {
  pr: 'acme-labs/checkout#418',
  repo: 'acme-labs/checkout',
  sha: 'abcdef1',
  id: 'wf_7c1e',
  kind: 'fixed',
  message: 'In abcdef1.',
  body: 'jobs/ runs on a cron.',
}

beforeEach(seedCheckout)

test('a tool that breaks keeps its reason from the agent and tells its operator', async () => {
  const names = await listTools()
  const fault = new Error('Failed query: select "id" from "repository" params: mina')
  const broken = spyOn(db, 'select').mockImplementation(() => {
    throw fault
  })
  const heard: [unknown, string][] = []
  for (const name of names) {
    const { text, isError } = await callTool(name, EVERY_ARGUMENT, LOOP_KEY, (error, tool) =>
      heard.push([error, tool]),
    )
    expect(isError).toBe(true)
    expect(text).toStartWith(`${name} failed inside CodeWhiskers`)
    expect(text).not.toContain('select')
  }
  broken.mockRestore()
  expect(names.length).toBeGreaterThan(10)
  expect(heard).toEqual(names.map((name) => [fault, name]))
})

test('a call the schema refuses is the agent to fix, not a fault', async () => {
  const heard: string[] = []
  const answer = await callTool('review_status', { pr: 'nonsense' }, LOOP_KEY, (_, tool) =>
    heard.push(tool),
  )
  expect(answer).toMatchObject({ isError: true })
  expect(answer.text).toContain('owner/repo#number')
  expect(heard).toEqual([])
})
