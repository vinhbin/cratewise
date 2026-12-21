// Minutes relative to release. Same-day runs, one van, equal crate sizes.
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
export const hhmm = (n) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
export const clock = (n, start = 900) => {
  const h = Math.floor((start + n) / 60)
  return (h % 12 || 12) + ':' + String((start + n) % 60).padStart(2, '0') + (h >= 12 ? ' PM' : ' AM')
}
export function validate(data) {
  const int = (n, max, min = 0) => Number.isInteger(n) && n >= min && n <= max
  const custom = Array.isArray(data?.matrix)
  const size = data?.sites?.length
  const count = data?.supply?.length
  if (
    !data ||
    !Array.isArray(data.supply) ||
    !Array.isArray(data.sites) ||
    !(custom ? int(size, 6) && int(count, 6, 1) : size === 4 && count === 3) ||
    !data.supply.every((n) => int(n, custom ? 500 : 20)) ||
    total(data.supply) > (custom ? 500 : 36) ||
    !int(data.delay, custom ? 1439 - data.start : 60) ||
    !data.sites.every(
      (s) =>
        s &&
        int(s.capacity, custom ? 500 : 36) &&
        int(s.close, custom ? 1439 - data.start : 120, custom ? -1439 : 1) &&
        int(s.open ?? 0, 1439, -1439) &&
        (s.open ?? 0) <= s.close &&
        int(s.service ?? unload, 60, 1) &&
        Array.isArray(s.accepts) &&
        s.accepts.length === count &&
        s.accepts.every((x) => typeof x === 'boolean'),
    )
  )
    throw Error(
      custom
        ? 'Check whole crate quantities, same-day opening hours and service times. Maximum 500 crates, six crops and six recipients.'
        : 'Use whole crates, up to 20 of each crop and 36 in the van. Check capacity, closing times and delay.',
    )
  if (
    custom &&
    (!int(data.start, 1439) ||
      data.matrix.length !== size + 1 ||
      !data.matrix.every(
        (row, i) =>
          Array.isArray(row) &&
          row.length === size + 1 &&
          row.every((v, j) => (i === j ? v === 0 : int(v, 600, 1))),
      ))
  )
    throw Error(
      'Enter a square matrix with one row per location. Use zero on the diagonal and 1 to 600 driving minutes elsewhere.',
    )
}

// Integer maximum flow, with a reverse edge for every assignment. Reassigning
// a crate can free a scarce receiver for produce another site cannot accept.
function allocate({ supply, sites }, stops) {
  const first = supply.length + 1
  const sink = first + stops.length
  const residual = Array.from({ length: sink + 1 }, () => Array(sink + 1).fill(0))
  supply.forEach((n, k) => (residual[0][k + 1] = n))
  stops.forEach(({ id }, i) => {
    const site = sites[id - 1]
    site.accepts.forEach((yes, k) => (residual[k + 1][first + i] = yes ? 500 : 0))
    residual[first + i][sink] = site.capacity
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
    let count = 500
    for (let v = sink; v; v = parent[v]) count = Math.min(count, residual[parent[v]][v])
    for (let v = sink; v; v = parent[v]) {
      residual[parent[v]][v] -= count
      residual[v][parent[v]] += count
    }
  }
  const leftover = residual[0].slice(1, first)
  const drops = stops.map((stop, i) => ({ ...stop, load: residual[first + i].slice(1, first) }))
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
    const leg = (data.matrix ?? travel)[from][d.id]
    const site = data.sites[d.id - 1]
    drive += leg
    d.arrive = at + leg
    d.finish = Math.max(d.arrive, site.open ?? 0) + (site.service ?? unload)
    if (d.finish > site.close) return null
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
    .map((s, i) => ({
      id: i + 1,
      finish: Math.max(s.open ?? 0, at + (data.matrix ?? travel)[from][i + 1]) + (s.service ?? unload),
      distance: (data.matrix ?? travel)[from][i + 1],
    }))
    .filter(({ id, finish }) => {
      const site = data.sites[id - 1]
      return (
        !stops.some((d) => d.id === id) &&
        site.capacity &&
        finish <= site.close &&
        site.accepts.some((yes, k) => yes && data.supply[k])
      )
    })
    .sort((a, b) => a.distance - b.distance || a.id - b.id)
}
export function solve(data) {
  validate(data)
  let best = evaluate(data, []),
    checked = 0
  function visit(stops) {
    checked++
    const plan = evaluate(data, stops)
    if (
      plan &&
      (plan.placed > best.placed || (plan.placed === best.placed && plan.finish < best.finish))
    )
      best = plan
    for (const next of choices(data, stops)) visit([...stops, next])
  }
  visit([])
  let sequence = [],
    nearest = evaluate(data, sequence)
  for (;;) {
    const candidate = choices(data, sequence).find(
      (n) => evaluate(data, [...sequence, n])?.placed > nearest.placed,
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
  if (
    Math.max(s.open ?? 0, data.delay + (data.matrix ?? travel)[0][id]) + (s.service ?? unload) >
    s.close
  )
    return 'Closes before a direct drop can finish'
  if (!s.accepts.some((yes, i) => yes && data.supply[i])) return 'No matching produce'
  const drop = plan.drops.find((d) => d.id === id)
  if (drop) return s.close - drop.finish + ' min before close'
  return plan.placed === total(data.supply) ? 'All crates fit elsewhere' : 'Skipped in this stop order'
}
