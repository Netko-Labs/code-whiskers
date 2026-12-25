import assert from 'node:assert/strict'
import { createHmac, randomBytes } from 'node:crypto'
import * as Sentry from '@sentry/node'
import { SQL } from 'bun'

/**
 * One error, from the SDK that catches it to the alert it becomes: ingest and evaluation in the
 * worker, firing and delivery in studio. What breaks is named by its part of that path. The apps,
 * their secrets and the one host they can send an alert to come from `repo smoke --then`.
 */
const POLL_MS = 250
/** For what is there at once, on a machine with other things to do. */
const SOON_MS = 30_000
/** The worker's passes are a minute apart, and a starved machine may lose one to a time limit. */
const PASS_MS = 180_000
/** Studio's three attempts of 8 s, with up to 6 and 60 s between them. */
const DELIVERY_MS = 100_000

const INSTALLATION = 1
const MESSAGE = 'the card was declined twice'

type Project = { id: string; name: string; keys: [{ publicKey: string }] }
type Rule = {
  id: string
  /** The project that got this rule when it was made. */
  defaultFor: string | null
  isWaiting: boolean
  lastEvaluatedAt: string | null
}
type Delivery = { attempts: number; error: string | null }
type Firing = { subjectRef: string; isSending: boolean; deliveries: Delivery[] }
type Issue = { id: string; title: string }
type Sent = { url: string; body: string }

function given(name: string): string {
  const value = Bun.env[name]
  assert.ok(value, `${name} is missing: start this with bun run repo smoke --then`)
  return value
}
const STUDIO_URL = given('STUDIO_URL')
const hookOf = (origin: string) => `${origin}/on-call`

async function part<T>(name: string, walk: () => Promise<T>): Promise<T> {
  const startedAt = performance.now()
  try {
    const found = await walk()
    console.log(`✅ ${name} (${((performance.now() - startedAt) / 1_000).toFixed(1)} s)`)
    return found
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`the alert path breaks at ${name}: ${reason}`)
  }
}

/** Asks until there is an answer. `missing` says what is wrong when none comes. */
async function until<T>(
  limitMs: number,
  missing: string,
  ask: () => Promise<T | undefined>,
): Promise<T> {
  const end = Date.now() + limitMs
  while (Date.now() < end) {
    const answer = await ask()
    if (answer) return answer
    await Bun.sleep(POLL_MS)
  }
  throw new Error(`${missing} after ${limitMs / 1_000} s`)
}

/** Somebody signed in who belongs to an approved account, which otherwise takes GitHub. */
async function signIn(): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const database = new SQL(given('STUDIO_DATABASE_URL'), { max: 1 })
  await database.begin(async (sql) => {
    await sql`insert into "user" (id, name, email) values ('ana', 'Ana', 'ana@acme.test')`
    await sql`insert into session (id, user_id, token, expires_at, updated_at)
      values ('ana', 'ana', ${token}, now() + interval '2 days', now())`
    await sql`insert into organization (installation_id, login, account_type)
      values (${INSTALLATION}, 'acme', 'Organization')`
    await sql`insert into organization_member (installation_id, user_id)
      values (${INSTALLATION}, 'ana')`
    await sql`insert into setting (key, value)
      values ('github.approved_installations', jsonb_build_array(${INSTALLATION}::int))`
  })
  await database.close()
  const signature = createHmac('sha256', given('AUTH_SECRET')).update(token).digest('base64')
  return `studio.session_token=${encodeURIComponent(`${token}.${signature}`)}`
}
const cookie = await part('account', signIn)

const ask = (method: string, path: string, body?: unknown) =>
  fetch(STUDIO_URL + path, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(SOON_MS),
  })

async function studio<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await ask(method, path, body)
  const answer = await response.text()
  assert.ok(response.ok, `${method} ${path} answered ${response.status}: ${answer}`)
  return JSON.parse(answer) as T
}

async function ruleOf({ id }: Project): Promise<Rule | undefined> {
  const rules = await studio<Rule[]>('GET', '/api/alerts')
  return rules.find(({ defaultFor }) => defaultFor === id)
}

const { project, idle } = await part('setup', async () => {
  const destination = { installationId: INSTALLATION, kind: 'webhook', name: 'On call' }
  const inside = { ...destination, url: hookOf('https://127.0.0.1') }
  const { status } = await ask('POST', '/api/integrations', inside)
  assert.equal(status, 422, 'studio takes a destination inside its own network')

  const project = await studio<Project>('POST', '/v1/projects', { name: 'Checkout' })
  // Never holds, so it says when a pass ended, which a rule whose alert studio refused does not.
  const idle = await studio<{ id: string }>('POST', '/api/alerts', {
    installationId: INSTALLATION,
    name: 'Idle',
    triggers: ['new_issue'],
    projectIds: [project.id],
    environment: 'nowhere',
  })
  await until(SOON_MS, 'studio gave the new project no rule', () => ruleOf(project))
  const outside = { ...destination, url: hookOf(given('OUTSIDE_URL')) }
  await studio('POST', '/api/integrations', outside)
  assert.equal((await ruleOf(project))?.isWaiting, false, 'the rule still waits for a destination')
  return { project, idle }
})

const issue = await part('ingest', async () => {
  const dsn = new URL(`/${project.id}`, STUDIO_URL)
  dsn.username = project.keys[0].publicKey
  Sentry.init({ dsn: dsn.href, environment: 'production' })
  let answer: number | undefined
  Sentry.getClient()?.on('afterSendEvent', (_event, { statusCode }) => {
    answer = statusCode
  })
  Sentry.captureException(new Error(MESSAGE))
  // For good: the SDK would report what goes wrong from here on as one more error.
  await Sentry.close(SOON_MS)
  assert.equal(answer, 200, `the SDK sent the error and was answered ${answer ?? 'nothing'}`)
  return await until(SOON_MS, 'the worker took the error and has no issue for it', async () => {
    const { issues } = await studio<{ issues: Issue[] }>(
      'GET',
      `/v1/issues?projectId=${project.id}`,
    )
    return issues.find(({ title }) => title.includes(MESSAGE))
  })
})
const storedAt = Date.now()

const wasEvaluated = ({ lastEvaluatedAt }: Rule) => Date.parse(lastEvaluatedAt ?? '') > storedAt
const firingsOf = ({ id }: Pick<Rule, 'id'>) =>
  studio<Firing[]>('GET', `/api/alerts/firings?ruleId=${id}`)

const { rule, firing } = await part('evaluation', async () => {
  // Once a pass is over, studio has heard of all it found.
  await until(PASS_MS, 'no pass over the alert rules has ended', async () => {
    const isOver = wasEvaluated(await studio<Rule>('GET', `/api/alerts/${idle.id}`))
    return isOver || undefined
  })
  const rule = await ruleOf(project)
  assert.ok(rule, 'the rule is gone')
  const [firing] = await firingsOf(rule)
  // Studio tells the worker the same whether it wrote an alert down or held it back.
  const isMissed = !firing && wasEvaluated(rule)
  assert.ok(!isMissed, 'the worker did not find the new issue, or studio kept no alert of it')
  assert.equal((await firingsOf(idle)).length, 0, 'the error set off a rule for elsewhere')
  return { rule, firing }
})

await part('firing', async () => {
  assert.ok(firing, 'the worker found the new issue and studio did not take the alert')
  assert.equal(firing.subjectRef, issue.id, 'the alert is about something else')
})

await part('delivery', async () => {
  const { deliveries } = await until(DELIVERY_MS, 'studio is still sending', async () => {
    const [firing] = await firingsOf(rule)
    return firing?.isSending ? undefined : firing
  })
  const [delivery] = deliveries
  assert.ok(delivery, 'the alert has no destination')
  const { attempts, error } = delivery
  assert.equal(error, null, `the destination ${error}, after ${attempts} attempts`)

  const outbox = await fetch(given('OUTBOX_URL'))
  const [sent, ...others] = (await outbox.json()) as Sent[]
  assert.ok(sent, 'studio says the alert was delivered, and nothing arrived')
  assert.ok(others.length < attempts, 'one error arrived as several alerts')
  assert.equal(sent.url, hookOf(given('OUTSIDE_URL')))
  const { title, text, url } = JSON.parse(sent.body) as Record<string, string>
  assert.equal(title, `New issue in ${project.name}`)
  assert.ok(text?.includes(MESSAGE), `the alert does not say what happened: ${text}`)
  assert.equal(url, `${STUDIO_URL}/console/issues/${issue.id}`)
})
console.log('✅ an error the Sentry SDK caught is an alert at its destination')
