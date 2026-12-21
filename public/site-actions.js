import { products, places, solve, total, clock, travel, unload } from './solver.js'
import { read, replace, status } from './state.js'
// Always redact custom names, addresses, coordinates and history before a
// model sees a tool result. The UI resolves IDs against its own local copy.
function view(d, peer) {
  const anonymous = !peer && !status().demo
  const crops = anonymous ? d.supply.map((_, i) => 'Crop ' + (i + 1)) : (d.names ?? products)
  const site = (id) =>
    anonymous ? (id ? 'Site ' + id : 'Origin') : (d.locations?.[id]?.name ?? places[id])
  const time = (n) => clock(n, d.start)
  const summary = (p) => ({
    placed: p.placed,
    remaining: Object.fromEntries(crops.map((x, i) => [x, p.leftover[i]])),
    driveMinutes: p.drive,
    finish: time(p.finish),
    stops: p.drops.map((v) => ({
      id: v.id,
      site: site(v.id),
      arrival: time(v.arrive),
      finish: time(v.finish),
      crates: v.load,
    })),
  })
  return { crops, site, time, summary }
}
const delay = {
  type: 'integer',
  minimum: 0,
  maximum: 1439,
  description: 'Absolute delay in minutes after the release time for this run.',
}
export function register(actions, get, peer = false) {
  function add(name, description, properties, required, execute, effect = 'read') {
    actions.register({
      name,
      description,
      effect,
      inputSchema: { type: 'object', properties, required, additionalProperties: false },
      execute,
      ...(peer ? { availability: 'bridge', callerOrigins: ['*'] } : {}),
    })
  }
  add(
    'inspect_shift',
    'Read anonymous load, window, service, capacity and driving constraints.',
    {},
    [],
    () => {
      const d = get(),
        v = view(d, peer)
      return {
        ok: true,
        scope: peer ? 'public example' : 'local run',
        products: v.crops,
        crates: d.supply,
        total: total(d.supply),
        pickup: v.site(0),
        delay: d.delay,
        release: v.time(0),
        departure: v.time(d.delay),
        travel: d.matrix ?? travel,
        sites: d.sites.map((s, i) => ({
          id: i + 1,
          site: v.site(i + 1),
          capacity: s.capacity,
          opens: v.time(s.open ?? 0),
          closes: v.time(s.close),
          service: s.service ?? unload,
          accepts: v.crops.filter((_, k) => s.accepts[k]),
        })),
      }
    },
  )
  add(
    'compare_routes',
    'Compute exact and nearest-first plans with an optional hypothetical offset after release.',
    { delay },
    [],
    (args) => {
      const d = get(),
        v = view(d, peer)
      const limit = d.matrix ? 1439 - d.start : 60
      if (args.delay !== undefined) {
        if (args.delay > limit || (!peer && status().history.length && args.delay < d.delay))
          return { ok: false, reason: 'Departure is outside this run.' }
        d.delay = args.delay
      }
      const { best, nearest, checked } = solve(d)
      return {
        ok: true,
        products: v.crops,
        delay: d.delay,
        limit,
        departure: v.time(d.delay),
        optimal: v.summary(best),
        nearest: v.summary(nearest),
        checked,
      }
    },
  )
  add(
    'test_closure',
    'Test losing one receiver identified by inspect_shift.',
    { id: { type: 'integer', minimum: 1, maximum: 6 } },
    ['id'],
    ({ id }) => {
      const d = get(),
        v = view(d, peer)
      if (!d.sites[id - 1]) return { ok: false, reason: 'This receiver is not active.' }
      const before = solve(d).best
      d.sites[id - 1].capacity = 0
      const after = solve(d).best
      return {
        ok: true,
        id,
        site: v.site(id),
        lost: before.placed - after.placed,
        products: v.crops,
        alternative: v.summary(after),
      }
    },
  )
  if (!peer)
    add(
      'set_delay',
      'Replan at this offset. Active driver files and closed runs are locked.',
      { delay },
      ['delay'],
      ({ delay }) => {
        const d = read(),
          v = view(d, false)
        d.delay = delay
        try {
          replace(d)
        } catch {
          return { ok: false, reason: 'Run is locked or departure is invalid. Review locally.' }
        }
        return {
          ok: true,
          departure: v.time(delay),
          optimal: v.summary(solve(d).best),
          products: v.crops,
        }
      },
      'irreversible',
    )
}
export const registerActions = (actions) => register(actions, read)
