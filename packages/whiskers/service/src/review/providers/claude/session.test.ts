import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { reviewConfigFrom, whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { createTokenTally } from '../../../shared/llm'
import { createClaudeProvider } from './claude'
import { openClaudeSession } from './session'

type ToolCall = { name: string; input: unknown }
type ApiRequest = { model: string; tools: { name: string }[] } & Record<string, unknown>

const requests: ApiRequest[] = []
let replies: ToolCall[] = []

function streamed(call: ToolCall | undefined, model: string): Response {
  const id = requests.length
  const block = call
    ? { type: 'tool_use', id: `toolu_${id}`, name: call.name, input: {} }
    : { type: 'text', text: '' }
  const delta = call
    ? { type: 'input_json_delta', partial_json: JSON.stringify(call.input) }
    : { type: 'text_delta', text: 'done' }
  const usage = { input_tokens: 100, output_tokens: 1 }
  const message = { id: `msg_${id}`, type: 'message', role: 'assistant', model, content: [], usage }
  const events = [
    { type: 'message_start', message },
    { type: 'content_block_start', index: 0, content_block: block },
    { type: 'content_block_delta', index: 0, delta },
    { type: 'content_block_stop', index: 0 },
    {
      type: 'message_delta',
      delta: { stop_reason: call ? 'tool_use' : 'end_turn' },
      usage: { output_tokens: 20 },
    },
    { type: 'message_stop' },
  ]
  const body = events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
  return new Response(body, { headers: { 'content-type': 'text/event-stream' } })
}

const api = Bun.serve({
  port: 0,
  fetch: async (request) => {
    if (new URL(request.url).pathname !== '/v1/messages') return new Response(null, { status: 404 })
    const body = (await request.json()) as ApiRequest
    requests.push(body)
    return streamed(replies.shift(), body.model)
  },
})
const baseUrl = process.env.ANTHROPIC_BASE_URL
process.env.ANTHROPIC_BASE_URL = api.url.origin

beforeEach(() => void requests.splice(0))
afterAll(() => {
  if (baseUrl === undefined) delete process.env.ANTHROPIC_BASE_URL
  else process.env.ANTHROPIC_BASE_URL = baseUrl
  api.stop(true)
})

const SPEC = {
  config: reviewConfigFrom({ REVIEW_PROVIDER: 'claude' }),
  limits: { maxTurns: 10, timeoutMs: 45_000 },
  binary: null,
  credentials: { ANTHROPIC_API_KEY: 'sk-ant-test' },
}

async function checkoutWith(source: string) {
  const dir = await mkdtemp(join(tmpdir(), 'whiskers-session-'))
  await mkdir(join(dir, 'src'))
  await writeFile(join(dir, 'src', 'a.ts'), source)
  const destroy = () => rm(dir, { recursive: true, force: true })
  return { dir, root: await realpath(dir), destroy }
}

const finding = (title: string): LlmFinding => ({
  file: 'src/a.ts',
  line: 1,
  severity: 'high',
  category: 'bug',
  title,
  body: 'It is one.',
  suggestion: null,
  evidence: 'export const a = 1',
  doneWhen: 'a is two',
})

describe('a Claude review against a stand-in API', () => {
  test('the shipped binary raises and checks on Sonnet 5.6, reading the checkout only', async () => {
    const checkout = await checkoutWith('export const a = 1\n')
    replies = [
      { name: 'Read', input: { file_path: '/etc/hosts' } },
      { name: 'Read', input: { file_path: join(checkout.root, 'src', 'a.ts') } },
      {
        name: 'StructuredOutput',
        input: {
          findings: [finding('real'), finding('imagined')],
          summary: 'two',
          verdict: 'request_changes',
        },
      },
      {
        name: 'StructuredOutput',
        input: {
          verdicts: [
            { index: 0, keep: true, severity: 'medium', reason: 'the code proves it' },
            { index: 1, keep: false, severity: 'low', reason: 'handled elsewhere' },
          ],
        },
      },
    ]
    const session = await openClaudeSession(SPEC, checkout)
    const review = await session
      .review('+export const a = 1', '', createTokenTally())
      .finally(() => session.close())

    expect(review.findings.map((f) => [f.title, f.severity])).toEqual([['real', 'medium']])
    expect(review.verdict).toBe('approve')

    expect(new Set(requests.map((r) => r.model))).toEqual(new Set(['claude-sonnet-5-6']))
    for (const request of requests) {
      expect(request).toMatchObject({ thinking: { type: 'adaptive' } })
      expect(request).toHaveProperty('output_config.effort', 'medium')
      for (const refused of ['tool_choice', 'temperature', 'top_p', 'top_k']) {
        expect(request).not.toHaveProperty(refused)
      }
    }
    expect(JSON.stringify(requests[1])).toContain('only files inside the checkout can be read')
    expect(JSON.stringify(requests[2])).toContain('export const a = 1')
  }, 60_000)

  test('a disputed finding is read again by the checker, not by the reviewer', async () => {
    const checkout = await checkoutWith('export const a = 2\n')
    const ruling = {
      ruling: 'withdrawn',
      reason: 'a is two already.',
      file: 'src/a.ts',
      line: 1,
      evidence: 'export const a = 2',
    }
    const path = join(checkout.root, 'src', 'a.ts')
    replies = [
      { name: 'Read', input: { file_path: path } },
      { name: 'StructuredOutput', input: { ...ruling, file: path } },
    ]
    const config = { ...SPEC.config, model: 'claude-opus-5-5', verifyModel: 'claude-sonnet-5-6' }
    const session = await openClaudeSession({ ...SPEC, config }, checkout)
    const tokens = createTokenTally()
    const answer = await session
      .rule('<objection>a is two</objection>', tokens)
      .finally(() => session.close())

    expect(answer).toEqual(ruling as typeof answer)
    expect(tokens.input).toBeGreaterThan(0)
    expect(new Set(requests.map((r) => r.model))).toEqual(new Set(['claude-sonnet-5-6']))
    expect(JSON.stringify(requests[0])).toContain('<objection>a is two</objection>')
    expect(JSON.stringify(requests[0])).toContain('You settle a dispute about one finding')
    expect(JSON.stringify(requests[1])).toContain('export const a = 2')
  }, 60_000)

  test('blockers of earlier rounds are checked by the checker, in the checkout the review has open', async () => {
    const checkout = await checkoutWith('export const a = 2\n')
    const [secret, held] = ['sk-ant-oat01-0000000000000000', 'a is still one.']
    const fixed = { ruling: 'fixed', file: 'src/a.ts', line: 1, evidence: 'export const a = 2' }
    const open = { ruling: 'open', file: null, line: null, evidence: null }
    const answer = (rulings: unknown[]) => ({ name: 'StructuredOutput', input: { rulings } })
    const path = join(checkout.root, 'src', 'a.ts')
    replies = [
      { name: 'Read', input: { file_path: path } },
      // It opened the file by this name, and may answer with it.
      answer([
        { blocker: 1, reason: `a is two, not ${secret}.`, ...fixed, file: path },
        { blocker: 2, reason: held, ...open },
      ]),
      answer([{ blocker: 1, reason: held, ...open }]),
    ]
    const config = { ...SPEC.config, model: 'claude-opus-5-5', verifyModel: 'claude-sonnet-5-6' }
    const session = await openClaudeSession({ ...SPEC, config }, checkout)
    const tokens = createTokenTally()
    const first = await session.recheck('Blockers of earlier rounds: 2.', tokens)
    const second = await session
      .recheck('Blockers of earlier rounds: 1.', tokens)
      .finally(() => session.close())

    expect(first.rulings).toMatchObject([
      { blocker: 1, ...fixed, reason: expect.not.stringContaining(secret) },
      { blocker: 2, ...open, reason: held },
    ])
    expect(second.rulings).toHaveLength(1)
    expect(tokens).toMatchObject({ verifyModel: 'claude-sonnet-5-6' })
    expect(new Set(requests.map((r) => r.model))).toEqual(new Set(['claude-sonnet-5-6']))
    expect(JSON.stringify(requests[0])).toContain('Blockers of earlier rounds: 2.')
    expect(JSON.stringify(requests[0])).toContain('whether the blockers of earlier review rounds')
    expect(JSON.stringify(requests[1])).toContain('export const a = 2')
  }, 60_000)

  test("a test of the checker asks the checker's own model", async () => {
    requests.length = 0
    replies = [
      {
        name: 'StructuredOutput',
        input: { findings: [], summary: 'nothing', verdict: 'approve' },
      },
    ]
    const review = reviewConfigFrom({
      REVIEW_PROVIDER: 'claude',
      REVIEW_VERIFY_MODEL: 'claude-haiku-5-5',
    })
    const { checker } = createClaudeProvider(
      { ...whiskersEnvConfig, review },
      { ANTHROPIC_API_KEY: 'sk-ant-test' },
    )
    expect(await checker?.probe(createTokenTally())).toMatchObject({ verdict: 'approve' })
    expect(new Set(requests.map((r) => r.model))).toEqual(new Set(['claude-haiku-5-5']))
  }, 60_000)
})
