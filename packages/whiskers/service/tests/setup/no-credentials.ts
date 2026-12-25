// Run by github-problems.test.ts as a process of its own: what the worker signs in with is read at load.
const PUBLIC = '/repos/acme/open/pulls/1'

globalThis.fetch = Object.assign(
  async (input: string | URL | Request) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input)
    if (pathname === PUBLIC) return Response.json({ title: 'Anybody can read this' })
    return Response.json({ message: 'Not Found' }, { status: 404 })
  },
  { preconnect: () => {} },
)

const { octokitFor } = await import('../../src/review/github')
const read = async (repo: string) => {
  const octokit = await octokitFor('acme', repo)
  return await octokit.rest.pulls.get({ owner: 'acme', repo, pull_number: 1 }).then(
    ({ data }) => data.title,
    ({ status, message }: { status: number; message: string }) => [status, message],
  )
}
console.log(JSON.stringify([await read('open'), await read('closed')]))
