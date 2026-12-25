import { expect, test } from 'bun:test'

const SCRIPT = `
  const { createLogger } = await import('${import.meta.dir}/../src')
  const logger = createLogger('shop')
  const err = new TypeError('x is not a function')
  logger.error({ path: '/cart', err }, 'failed')
  logger.warn({ path: '/cart', err }, 'refused')
`

test('a fault is logged with its stack, a warning in one short line', () => {
  const { stdout } = Bun.spawnSync([process.execPath, '-e', SCRIPT], {
    env: { NODE_ENV: 'production' },
  })
  const [fault, warning] = stdout
    .toString()
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  const about = { namespace: '[shop]', path: '/cart', err: 'TypeError: x is not a function' }
  expect(fault).toMatchObject({ level: 'error', msg: 'failed', ...about })
  expect(fault.stack).toMatch(/^\s+at /)
  expect(warning).toMatchObject({ level: 'warn', msg: 'refused', ...about })
  expect(warning).not.toHaveProperty('stack')
})
