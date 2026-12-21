import { test } from 'node:test'
import assert from 'node:assert/strict'
import { solve, travel, defaults, validate, total } from '../public/solver.js'
import { registerActions } from '../public/bridge/bridge-actions.js'

test('sample and nearest-first honor closing times', () => {
  const { best, nearest } = solve(defaults)
  assert.deepEqual(
    best.drops.map((d) => d.id),
    [2, 1, 3, 4],
  )
  assert.deepEqual([best.placed, nearest.placed, best.drive, nearest.drive], [30, 22, 35, 22])
  assert.deepEqual(nearest.leftover, [0, 0, 8])
})
test('exactly at closing allowed, one minute later rejected', () => {
  assert(solve({ ...defaults, delay: 3 }).best.drops.some((d) => d.id === 2))
  assert(!solve({ ...defaults, delay: 4 }).best.drops.some((d) => d.id === 2))
})
test('closed, incompatible and empty shifts', () => {
  const d = structuredClone(defaults)
  d.sites.forEach((s) => (s.capacity = 0))
  assert.equal(solve(d).best.placed, 0)
  assert.equal(solve({ ...defaults, supply: [0, 0, 0] }).best.finish, 0)
  const no = structuredClone(defaults)
  no.sites.forEach((s) => s.accepts.fill(false))
  assert.equal(solve(no).best.placed, 0)
})
test('invalid input cannot produce a plan', () => {
  for (const supply of [
    [1, -1, 2],
    [1.2, 1, 2],
    [20, 20, 10],
    [21, 0, 0],
    [1, 2],
  ])
    assert.throws(() => validate({ ...defaults, supply }))
  for (const delay of [NaN, -1, 0.1, 61]) assert.throws(() => validate({ ...defaults, delay }))
})
test('read-only partner bridge returns fresh fixture and rejects write by omission', () => {
  const tools = {}
  registerActions({ register: (a) => (tools[a.name] = a) })
  assert.deepEqual(Object.keys(tools), ['inspect_shift', 'compare_routes', 'test_closure'])
  for (const a of Object.values(tools)) assert.equal(a.effect, 'read')
  assert.equal(tools.test_closure.execute({ id: 2 }).lost, 8)
  assert.equal(tools.inspect_shift.execute().sites[1].capacity, 8)
})

// Independent exhaustive oracle for small cases. First enumerate the recipient
// of every individual crate (including leaving it behind), then permute only
// the sites with assigned crates. No flow or production route logic is reused.
function oracle(data) {
  const crates = data.supply.flatMap((n, k) => Array(n).fill(k))
  const counts = [0, 0, 0, 0]
  let placed = 0,
    finish = data.delay
  function drive(pending, prev, time, n) {
    if (!pending.length && (n > placed || (n === placed && time < finish))) {
      placed = n
      finish = time
    }
    for (const i of pending) {
      const end = time + travel[prev][i + 1] + 4
      if (end <= data.sites[i].close)
        drive(
          pending.filter((x) => x !== i),
          i + 1,
          end,
          n,
        )
    }
  }
  function give(j) {
    if (j === crates.length)
      return drive(
        [0, 1, 2, 3].filter((i) => counts[i]),
        0,
        data.delay,
        total(counts),
      )
    give(j + 1)
    data.sites.forEach((s, i) => {
      if (counts[i] < s.capacity && s.accepts[crates[j]]) {
        counts[i]++
        give(j + 1)
        counts[i]--
      }
    })
  }
  give(0)
  return [placed, finish]
}
test('96 small instances match exhaustive per-crate assignments and earliest finish', () => {
  let seed = 830
  const random = (n) => {
    seed = (seed * 48271) % 2147483647
    return Math.floor((n * seed) / 2147483647)
  }
  for (let i = 0; i < 96; i++) {
    const d = structuredClone(defaults)
    d.supply = [random(3), random(3), random(3)]
    d.delay = random(10)
    d.sites = d.sites.map(() => ({
      capacity: random(4),
      close: 12 + random(41),
      accepts: [!!random(2), !!random(2), !!random(2)],
    }))
    const { best } = solve(d)
    assert.deepEqual([best.placed, best.finish], oracle(d))
  }
})
