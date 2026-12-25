import { describe, expect, test } from 'bun:test'
import { handleMcpRequest } from './server'
import type { McpCaller } from './types'
import { parsePrRef } from './utils'

const caller: McpCaller = { name: 'laptop', userId: 'u', scope: 'loop' }

function rpc(method: string, params: Record<string, unknown> = {}, id = 1) {
  return new Request('https://whiskers.test/api/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-06-18',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  })
}

describe('handleMcpRequest', () => {
  test('introduces itself with the loop instructions', async () => {
    const response = await handleMcpRequest(
      rpc('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '0' },
      }),
      caller,
    )
    const body = (await response.json()) as {
      result: { serverInfo: { name: string }; instructions: string }
    }
    expect(body.result.serverInfo.name).toBe('code-whiskers')
    expect(body.result.instructions).toContain('wait_for_review')
  })

  test('lists the loop, memory and merge tools', async () => {
    const response = await handleMcpRequest(rpc('tools/list'), caller)
    const body = (await response.json()) as { result: { tools: { name: string }[] } }
    expect(body.result.tools.map((tool) => tool.name).sort()).toEqual([
      'get_findings',
      'get_merge_brief',
      'get_pr_context',
      'memory_search',
      'memory_write',
      'merge_pr',
      'merge_readiness',
      'reply_to_finding',
      'request_review',
      'review_status',
      'wait_for_review',
    ])
  })

  test('keeps an agent from answering a finding under the name of its person', async () => {
    const response = await handleMcpRequest(rpc('tools/list'), caller)
    const body = (await response.json()) as {
      result: { tools: { name: string; description: string }[] }
    }
    const reply = body.result.tools.find(({ name }) => name === 'reply_to_finding')
    expect(reply?.description).toContain(
      'Never answer a finding or resolve its conversation with `gh`',
    )
  })

  test('a malformed pull request reference is a tool error, not a crash', async () => {
    const response = await handleMcpRequest(
      rpc('tools/call', { name: 'review_status', arguments: { pr: 'not-a-pr' } }),
      caller,
    )
    const body = (await response.json()) as { result: { isError: boolean } }
    expect(body.result.isError).toBe(true)
  })
})

describe('oversized requests', () => {
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  }

  test('a body that says it is too large is refused unread', async () => {
    let isRead = false
    const body = new ReadableStream(
      {
        pull(controller) {
          isRead = true
          controller.close()
        },
      },
      { highWaterMark: 0 },
    )
    const response = await handleMcpRequest(
      new Request('https://whiskers.test/api/mcp', {
        method: 'POST',
        headers: { ...headers, 'content-length': String(300 * 1024) },
        body,
      }),
      caller,
    )
    expect(response.status).toBe(413)
    expect(isRead).toBe(false)
  })

  test('a body that does not say so is dropped once it passes the limit', async () => {
    let sent = 0
    const body = new ReadableStream({
      pull(controller) {
        sent += 1
        controller.enqueue(new Uint8Array(64 * 1024).fill(32))
        if (sent > 1_000) controller.close()
      },
    })
    const response = await handleMcpRequest(
      new Request('https://whiskers.test/api/mcp', { method: 'POST', headers, body }),
      caller,
    )
    expect(response.status).toBe(413)
    expect(sent).toBeLessThan(10)
  })

  test('a list far beyond what any tool takes is refused before it is validated', async () => {
    const response = await handleMcpRequest(
      rpc('tools/call', {
        name: 'memory_search',
        arguments: { repo: 'acme/shop', paths: Array.from({ length: 5_000 }, () => 0) },
      }),
      caller,
    )
    const { result } = (await response.json()) as {
      result: { isError: boolean; content: { text: string }[] }
    }
    expect(result.isError).toBe(true)
    expect(result.content[0]?.text).toContain('more than the maximum of 1000')
  })
})

describe('parsePrRef', () => {
  test('reads owner/repo#number', () => {
    expect(parsePrRef('Netko-Labs/graphya#41')).toEqual({
      owner: 'Netko-Labs',
      repo: 'graphya',
      number: 41,
      slug: 'Netko-Labs/graphya',
    })
    expect(parsePrRef('graphya#41')).toBeNull()
  })
})
