import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHub } from '../sessions.js'
import { sample, asInput, asCSV, importInput } from '../public/format.js'
import { solve } from '../public/solver.js'

test('input files preserve directional times, waiting and each crop', () => {
  const spec = asInput(sample())
  spec.depot.name = 'Market, produce side'
  spec.recipients[1].opens = '15:12'
  spec.driveMinutes[0][2] = 7
  const parsed = importInput(asCSV(spec))
  assert.deepEqual(parsed, importInput(JSON.stringify(spec)))
  assert.equal(parsed.matrix[2][0], 10)
  const first = solve(parsed).best.drops[0]
  assert.equal(first.arrive, 7)
  assert.equal(first.finish, 16)
  spec.depot.lat = 200
  assert.throws(() => importInput(JSON.stringify(spec)))
})
test('role scopes hide addresses, unauthorized changes, stale retries and revoked links', () => {
  const h = createHub('http://localhost:4311')
  const call = (token, op, extra = {}, local = false) => h.act({ token, op, ...extra }, local)
  const input = asInput(sample())
  input.depot.address = 'Private loading gate'
  assert.throws(() => h.act({ op: 'create', spec: input }, false))
  const { token } = h.act({ op: 'create', spec: input }, true)
  assert.throws(() => call(token, 'read'))
  const read = () => call(token, 'read', {}, true)
  const key = read().keys[0]
  const pair = (role, rotate = false) =>
    call(token, 'links', { for: role, key, rotate }, true).url.split('#')[1]
  const pantry = pair('pantry'),
    driver = pair('driver')
  assert(!JSON.stringify(call(pantry, 'read')).includes('Private loading gate'))
  assert(!JSON.stringify(call(driver, 'read')).includes(input.recipients[3].name))
  assert.throws(() => call(driver, 'capacity', { capacity: 0, version: 1 }))
  assert.throws(() => call(pantry, 'end', { version: 1 }))
  assert.equal(call(pantry, 'capacity', { capacity: 0, version: 1 }).capacity, 0)
  assert.throws(() => call(pantry, 'capacity', { capacity: 2, version: 1 }))
  assert.equal(read().version, 2)
  const fresh = pair('pantry', true)
  assert.throws(() => call(pantry, 'read'))
  assert.equal(call(fresh, 'read').capacity, 0)
  call(token, 'end', { version: 2 }, true)
  for (const expired of [driver, fresh, token]) assert.throws(() => call(expired, 'read', {}, true))
})
test('expired links stop working even without a manual end', () => {
  const h = createHub('http://localhost:4311', 0)
  const { token } = h.act({ op: 'create', practice: true }, true)
  assert.throws(() => h.act({ op: 'read', token }, true), /expired/)
})
test('driver cannot claim an unplanned quantity or submit the same stop twice', () => {
  const h = createHub('http://localhost:4311')
  const { token } = h.act({ op: 'create', practice: true }, true)
  const driver = h.act({ op: 'links', token, for: 'driver' }, true).url.split('#')[1]
  const record = { token: driver, op: 'deliver', time: '15:14', accepted: [8], reason: '', version: 1 }
  assert.throws(() => h.act({ ...record, accepted: [9] }, false))
  assert(h.act(record, false).closed)
  assert.throws(() => h.act(record, false))
  assert.equal(h.act({ token, op: 'read' }, true).history.length, 1)
})
