import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { call, newProject, type Project, REPOSITORY, today, v1 } from './setup'

let project: Project

const linkOf = async ({ id }: Project) =>
  (await v1<{ id: string; repository: string }[]>('GET', '/projects')).find((one) => one.id === id)
    ?.repository

async function hasLink(repository: string) {
  for (let tries = 0; tries < 200 && (await linkOf(project)) !== repository; tries += 1) {
    await Bun.sleep(10)
  }
  expect(await linkOf(project)).toBe(repository)
}

const deploy = (repository: string) =>
  call(
    'POST',
    `/api/${project.id}/deploys`,
    JSON.stringify({ version: '1.4.0', environment: 'production', repository }),
    { 'content-type': 'application/json', authorization: `DSN ${project.keys[0].publicKey}` },
  )

beforeEach(async () => {
  today.name = REPOSITORY.name
  project = await newProject('web')
  await v1('PATCH', `/projects/${project.id}`, { repository: 'acme/shop' })
})
afterEach(() => {
  today.name = REPOSITORY.name
})

describe('a repository that GitHub calls otherwise now', () => {
  test('gets its deploys recorded at once, and takes its project along', async () => {
    today.name = 'store'
    expect((await deploy('acme/store')).status).toBe(201)
    await hasLink('acme/store')
    const [release] = await v1<{ repository: string }[]>('GET', `/releases?projectId=${project.id}`)
    expect(release?.repository).toBe('acme/store')
    expect((await deploy('acme/shop')).status).toBe(201)
  })

  test('lets no other one in by its project’s client key', async () => {
    today.name = 'store'
    const answer = await deploy('acme/api')
    expect(answer.status).toBe(422)
    expect(await answer.json()).toEqual({
      error: "repository must be acme/shop, the project's own",
    })
  })
})
