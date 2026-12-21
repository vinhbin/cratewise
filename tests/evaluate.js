import assert from 'node:assert/strict'
import { defaults, travel, unload, total, solve } from '../public/solver.js'
let seed = 20261221
const draw = (n) => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) % n
const result = {
  cases: 0,
  better: 0,
  same: 0,
  worse: 0,
  planned: 0,
  baseline: 0,
  plannedDrive: 0,
  baselineDrive: 0,
  longerDrives: 0,
}
for (let i = 0; i < 100; i++) {
  const data = structuredClone(defaults)
  if (process.argv.includes('--initial'))
    data.sites[3] = { capacity: 6, close: 48, accepts: [true, false, true] }
  data.delay = draw(8)
  data.supply = [5 + draw(8), 5 + draw(8), 5 + draw(8)]
  for (const s of data.sites) {
    s.capacity = 4 + draw(9)
    s.close += draw(21) - 5
  }
  const { best, nearest } = solve(data)
  for (const plan of [best, nearest]) {
    let prev = 0,
      t = data.delay
    const remain = [...data.supply],
      seen = new Set()
    for (const d of plan.drops) {
      const s = data.sites[d.id - 1]
      assert(!seen.has(d.id))
      seen.add(d.id)
      t += travel[prev][d.id] + unload
      prev = d.id
      assert(t === d.finish && t <= s.close)
      assert(total(d.load) <= s.capacity && total(d.load) > 0)
      d.load.forEach((n, k) => {
        assert(Number.isInteger(n) && n >= 0 && (!n || s.accepts[k]))
        remain[k] -= n
        assert(remain[k] >= 0)
      })
    }
    assert.deepEqual(remain, plan.leftover)
    assert.equal(total(data.supply) - total(remain), plan.placed)
  }
  result.cases++
  result[best.placed === nearest.placed ? 'same' : best.placed > nearest.placed ? 'better' : 'worse']++
  result.planned += best.placed
  result.baseline += nearest.placed
  result.plannedDrive += best.drive
  result.baselineDrive += nearest.drive
  result.longerDrives += Number(best.drive > nearest.drive)
}
console.log(JSON.stringify(result, null, 2))
assert(result.better >= 10 && !result.worse)
