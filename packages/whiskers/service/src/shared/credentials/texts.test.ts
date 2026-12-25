import { expect, test } from 'bun:test'
import { withoutCredentials } from './texts'

test.each([
  ['401 for Authorization: Bearer s3cret', '401 for Authorization: Bearer [hidden]'],
  [
    'curl -H "Authorization: Bearer cw_abcdefghijklmnopqrst" /v1',
    'curl -H "Authorization: Bearer [hidden]" /v1',
  ],
  ['jwt expired: eyJhbGciOi.eyJzdWIiOi.s3cret for ada', 'jwt expired: [hidden] for ada'],
  [
    '-----BEGIN RSA PRIVATE KEY-----\ns3cret\n-----END RSA PRIVATE KEY----- is no key',
    '-----BEGIN RSA PRIVATE KEY-----[hidden]-----END RSA PRIVATE KEY----- is no key',
  ],
  ['-----BEGIN PRIVATE KEY-----\ns3cr', '-----BEGIN PRIVATE KEY-----[hidden]'],
  [
    '{"headers":{"authorization":"Basic s3cret","cookie":"sid=s3cr',
    '{"headers":{"authorization":[hidden],"cookie":[hidden]',
  ],
  [
    'prisma.user.create({ data: { email: "ada", password: "s3cret" } })',
    'prisma.user.create({ data: { email: "ada", password: [hidden] } })',
  ],
  ["{ accessToken: 's3cret', step: 2 }", '{ accessToken: [hidden], step: 2 }'],
  ["{'host': 'db', 'token': 's3cret'}", "{'host': 'db', 'token': [hidden]}"],
])('what opens something is taken out of a text: %p', (text, shown) => {
  expect(withoutCredentials(text)).toBe(shown)
})

test.each([
  'Bearer authentication is required',
  'WWW-Authenticate: Bearer realm="api", error="invalid_token"',
  "Unexpected token: '}'",
  'Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON',
  'password: must have 8 characters',
  'a JWT begins with eyJhbGciOi',
  '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----',
])('what only talks about it stays: %p', (text) => {
  expect(withoutCredentials(text)).toBe(text)
})
