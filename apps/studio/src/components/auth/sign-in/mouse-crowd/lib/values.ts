import type { Snippet } from './types'

export const SNIPPETS: Snippet[] = [
  {
    file: 'cart.ts',
    lines: ['const n = items.length', 'for (let i = 0; i <= n; i++)', '  sum += items[i].cents'],
    flaw: { at: 1, bug: '<=', fix: '<', says: 'Reads one past the end' },
  },
  {
    file: 'slug.ts',
    lines: ['const slug = (s: string) =>', '  s.toLowerCase().trim()', "   .replace(/\\s+/g, '-')"],
  },
  {
    file: 'admin.ts',
    lines: ["if (user.role = 'admin') {", '  allow(request)', '}'],
    flaw: { at: 0, bug: '=', fix: '===', says: 'Assigns, never compares' },
  },
  {
    file: 'post.ts',
    lines: [
      'const { id } = params',
      'const post = await getPost(id)',
      'if (!post) throw notFound()',
    ],
  },
  {
    file: 'orders.ts',
    lines: ['try {', '  await save(order)', '} catch {}'],
    flaw: { at: 2, bug: 'catch {}', fix: 'catch (e) { report(e) }', says: 'Hides a failed save' },
  },
  {
    file: 'cache.ts',
    lines: ['if (cache.has(key)) {', '  return cache.get(key)', '}'],
  },
  {
    file: 'list.ts',
    lines: ['const max = opts.max || 50', 'return rows.slice(0, max)'],
    flaw: { at: 0, bug: '||', fix: '??', says: 'Turns 0 into 50' },
  },
  {
    file: 'cart.test.ts',
    lines: ["test('empty cart', () => {", '  expect(total([])).toBe(0)', '})'],
  },
  {
    file: 'me.ts',
    lines: ['const me = getUser(id)', 'if (!me) return notFound()', 'return json(me.email)'],
    flaw: { at: 0, bug: 'getUser', fix: 'await getUser', says: 'Never awaited' },
  },
  {
    file: 'team.ts',
    lines: ['if (!isMember(user, team)) {', '  throw new Forbidden()', '}'],
  },
  {
    file: 'basket.py',
    lines: ['def add(item, cart=[]):', '    cart.append(item)', '    return cart'],
    flaw: { at: 0, bug: 'cart=[]', fix: 'cart', says: 'One list for every caller' },
  },
  {
    file: 'payment.ts',
    lines: ['await tx.insert(payments)', '  .values(payment)', '  .onConflictDoNothing()'],
  },
  {
    file: 'scores.js',
    lines: ['const top = scores', '  .sort()', '  .slice(-3)'],
    flaw: { at: 1, bug: 'sort()', fix: 'sort((a, b) => a - b)', says: 'Sorts numbers as text' },
  },
  {
    file: 'clock.ts',
    lines: ['const id = setTimeout(run, 50)', 'return () => clearTimeout(id)'],
  },
  {
    file: 'total.ts',
    lines: ['const total = rows.reduce(', '  (sum, r) => sum + r.cents', ')'],
    flaw: { at: 1, bug: 'r.cents', fix: 'r.cents, 0', says: 'Starts from no number' },
  },
  {
    file: 'price.ts',
    lines: ['const cents = Math.round(', '  Number(input) * 100,', ')'],
  },
  {
    file: 'search.ts',
    lines: ['const i = tags.indexOf(tag)', 'if (i) tags.splice(i, 1)', 'return tags'],
    flaw: { at: 1, bug: '(i)', fix: '(i >= 0)', says: 'Skips the first tag' },
  },
  {
    file: 'health.ts',
    lines: ['app.get(', "  '/health',", "  () => new Response('ok'))"],
  },
  {
    file: 'date.ts',
    lines: ['const m = now.getMonth()', 'const d = now.getDate()', "return [d, m].join('/')"],
    flaw: { at: 0, bug: 'getMonth()', fix: 'getMonth() + 1', says: 'January is month zero' },
  },
  {
    file: 'retry.ts',
    lines: ['const wait = 2 ** attempt', 'await sleep(wait * 100)', 'return run(attempt + 1)'],
  },
  {
    file: 'report.sql',
    lines: ['select id from orders', 'where paid_at = null', 'order by id'],
    flaw: { at: 1, bug: '= null', fix: 'is null', says: 'Never matches a row' },
  },
  {
    file: 'theme.ts',
    lines: ['const theme = isDark(system)', '  ? DARK', '  : LIGHT'],
  },
]
