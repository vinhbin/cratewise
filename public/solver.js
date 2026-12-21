// Minutes are relative to 15:00, when the produce is ready. One loaded van,
// no depot return, four minutes per visit. All boxes use one unit of space.
export const products = ['Tomatoes', 'Sweet corn', 'Blueberries']
export const places = [
  'Orchard Market',
  'West End Pantry',
  'Hilltop Kitchen',
  'River House',
  'Eastside Co-op',
]
export const travel = [
  [0, 6, 10, 12, 17],
  [6, 0, 9, 8, 14],
  [10, 9, 0, 11, 8],
  [12, 8, 11, 0, 8],
  [17, 14, 8, 8, 0],
]
export const unload = 4
export const defaults = {
  supply: [12, 10, 8],
  delay: 0,
  sites: [
    { capacity: 8, close: 43, accepts: [true, true, false] },
    { capacity: 8, close: 17, accepts: [false, false, true] },
    { capacity: 10, close: 56, accepts: [true, true, false] },
    { capacity: 6, close: 55, accepts: [true, false, false] },
  ],
}
export const total = (values) => values.reduce((a, b) => a + b, 0)
export const clock = (n) => 3 + Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') + ' PM'
export function validate(data) {
  const int = (n, max, min = 0) => Number.isInteger(n) && n >= min && n <= max
  if (
    !data ||
    !Array.isArray(data.supply) ||
    data.supply.length !== 3 ||
    !data.supply.every((n) => int(n, 20)) ||
    total(data.supply) > 36 ||
    !int(data.delay, 60) ||
    !Array.isArray(data.sites) ||
    data.sites.length !== 4 ||
    !data.sites.every(
      (s) =>
        s &&
        int(s.capacity, 36) &&
        int(s.close, 120, 1) &&
        Array.isArray(s.accepts) &&
        s.accepts.length === 3 &&
        s.accepts.every((x) => typeof x === 'boolean'),
    )
  )
    throw Error(
      'Use whole crates, up to 20 of each crop and 36 in the van. Check capacity, closing times and delay.',
    )
}

// Integer maximum flow, with a reverse edge for every assignment. Reassigning
// a crate can free a scarce receiver for produce another site cannot accept.
function allocate({ supply, sites }, stops) {
  const sink = 4 + stops.length
  const residual = Array.from({ length: sink + 1 }, () => Array(sink + 1).fill(0))
  supply.forEach((n, k) => (residual[0][k + 1] = n))
  stops.forEach(({ id }, i) => {
    const site = sites[id - 1]
    site.accepts.forEach((yes, k) => (residual[k + 1][4 + i] = yes ? 36 : 0))
    residual[4 + i][sink] = site.capacity
  })
  for (;;) {
    const queue = [0],
      parent = Array(sink + 1).fill(-1)
    parent[0] = 0
    for (const u of queue)
      residual[u].forEach((room, v) => {
        if (room && parent[v] < 0) {
          parent[v] = u
          queue.push(v)
        }
      })
    if (parent[sink] < 0) break
    let count = 36
    for (let v = sink; v; v = parent[v]) count = Math.min(count, residual[parent[v]][v])
    for (let v = sink; v; v = parent[v]) {
      residual[parent[v]][v] -= count
      residual[v][parent[v]] += count
    }
  }
  const leftover = residual[0].slice(1, 4)
  const drops = stops.map((stop, i) => ({ ...stop, load: residual[4 + i].slice(1, 4) }))
  return { drops, leftover, placed: total(supply) - total(leftover) }
}
function evaluate(data, stops) {
  const a = allocate(data, stops)
  // Remove redundant stops from the baseline and recompute arrival times.
  let at = data.delay,
    from = 0,
    drive = 0
  a.drops = a.drops.filter((d) => total(d.load))
  for (const d of a.drops) {
    const leg = travel[from][d.id]
    drive += leg
    d.arrive = at + leg
    d.finish = d.arrive + unload
    at = d.finish
    from = d.id
  }
  return { ...a, drive, finish: at }
}
function choices(data, stops) {
  const last = stops.at(-1),
    from = last?.id ?? 0,
    at = last?.finish ?? data.delay
  return data.sites
    .map((s, i) => ({ id: i + 1, finish: at + travel[from][i + 1] + unload }))
    .filter(({ id, finish }) => {
      const site = data.sites[id - 1]
      return (
        !stops.some((d) => d.id === id) &&
        site.capacity &&
        finish <= site.close &&
        site.accepts.some((yes, k) => yes && data.supply[k])
      )
    })
    .sort((a, b) => a.finish - b.finish || a.id - b.id)
}
export function solve(data) {
  validate(data)
  let best = evaluate(data, []),
    checked = 0
  function visit(stops) {
    checked++
    const plan = evaluate(data, stops)
    if (plan.placed > best.placed || (plan.placed === best.placed && plan.finish < best.finish))
      best = plan
    for (const next of choices(data, stops)) visit([...stops, next])
  }
  visit([])
  let sequence = [],
    nearest = evaluate(data, sequence)
  for (;;) {
    const candidate = choices(data, sequence).find(
      (n) => evaluate(data, [...sequence, n]).placed > nearest.placed,
    )
    if (!candidate) break
    sequence.push(candidate)
    nearest = evaluate(data, sequence)
  }
  return { best, nearest, checked }
}
export function explain(data, plan, id) {
  const s = data.sites[id - 1]
  if (!s.capacity) return 'No capacity'
  if (data.delay + travel[0][id] + unload > s.close) return 'Closes before a direct drop can finish'
  if (!s.accepts.some((yes, i) => yes && data.supply[i])) return 'No matching produce'
  const drop = plan.drops.find((d) => d.id === id)
  if (drop) return s.close - drop.finish + ' min before close'
  return plan.placed === total(data.supply) ? 'All crates fit elsewhere' : 'Skipped in this stop order'
}
