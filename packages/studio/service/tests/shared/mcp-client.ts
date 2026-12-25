import { user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { handleMcpRequest, type McpCaller, type ToolFaultListener } from '../../src/mcp'
import { saveGithubSnapshot } from '../../src/mutations'

export const LOOP_KEY: McpCaller = { name: 'laptop', userId: 'mina', scope: 'loop' }
export const PR = 'acme-labs/checkout#418'

/** Mina is in acme-labs, which has acme-labs/checkout; Eve has an account and nothing else. */
export async function seedCheckout(): Promise<void> {
  await emptyTestDatabase(db)
  await db.insert(user).values([
    { id: 'mina', name: 'Mina', email: 'mina@acme.test', githubLogin: 'mina' },
    { id: 'eve', name: 'Eve', email: 'eve@acme.test', githubLogin: 'eve' },
  ])
  await saveGithubSnapshot('mina', {
    organizations: [
      { installationId: 1, accountId: 900, login: 'acme-labs', accountType: 'Organization' },
    ],
    repositories: [{ id: 10, installationId: 1, owner: 'acme-labs', name: 'checkout' }],
    installed: [{ installationId: 1, repositoryIds: [10] }],
    unreadInstallationIds: [],
  })
}

function rpc(method: string, params: object = {}) {
  return new Request('https://whiskers.test/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
}

export async function listTools(): Promise<string[]> {
  const response = await handleMcpRequest(rpc('tools/list'), LOOP_KEY)
  const { result } = (await response.json()) as { result: { tools: { name: string }[] } }
  return result.tools.map((tool) => tool.name)
}

/** One tool call the way an agent sends it, over the endpoint's own request handler. */
export async function callTool(
  name: string,
  args: Record<string, unknown>,
  caller = LOOP_KEY,
  onFault?: ToolFaultListener,
) {
  const request = rpc('tools/call', { name, arguments: args })
  const response = await handleMcpRequest(request, caller, onFault)
  const { result } = (await response.json()) as {
    result: { content: { text: string }[]; isError?: boolean }
  }
  const text = result.content[0]?.text ?? ''
  return { text, isError: result.isError ?? false, json: () => JSON.parse(text) }
}

/** The same about that pull request. */
export const call = (name: string, args: Record<string, unknown> = {}, caller = LOOP_KEY) =>
  callTool(name, { pr: PR, ...args }, caller)
