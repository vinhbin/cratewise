import { products, places, clock, solve, total, travel, unload } from './solver.js'
import { read, replace } from './state.js'
function summary(p) {
  return {
    placed: p.placed,
    remaining: Object.fromEntries(products.map((x, i) => [x, p.leftover[i]])),
    driveMinutes: p.drive,
    finish: clock(p.finish),
    stops: p.drops.map((d) => ({
      id: d.id,
      site: places[d.id],
      arrival: clock(d.arrive),
      finish: clock(d.finish),
      crates: d.load,
    })),
  }
}
const delay = {
  type: 'integer',
  minimum: 0,
  maximum: 60,
  description: 'Absolute departure delay in minutes after 3 PM.',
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
    'Read the synthetic van load in crop order, IDs, receivers, capacities, closing times and driving minutes.',
    {},
    [],
    () => {
      const d = get()
      return {
        ok: true,
        scope: peer ? 'public sample' : 'current tab',
        products,
        crates: d.supply,
        total: total(d.supply),
        pickup: places[0],
        delay: d.delay,
        departure: clock(d.delay),
        unloadMinutes: unload,
        travel,
        sites: d.sites.map((s, i) => ({
          id: i + 1,
          site: places[i + 1],
          capacity: s.capacity,
          closes: clock(s.close),
          accepts: products.filter((_, k) => s.accepts[k]),
        })),
      }
    },
  )
  add(
    'compare_routes',
    'Compute exact and nearest-first plans. Optional delay replaces the current one for this calculation only.',
    { delay },
    [],
    (args) => {
      const d = get()
      if (args.delay !== undefined) d.delay = args.delay
      const { best, nearest, checked } = solve(d)
      return {
        ok: true,
        products,
        delay: d.delay,
        departure: clock(d.delay),
        optimal: summary(best),
        nearest: summary(nearest),
        checked,
      }
    },
  )
  add(
    'test_closure',
    'Calculate the new route and lost placement count if one pantry cannot receive anything.',
    { id: { type: 'integer', minimum: 1, maximum: 4 } },
    ['id'],
    ({ id }) => {
      const d = get()
      const before = solve(d).best
      d.sites[id - 1].capacity = 0
      const after = solve(d).best
      return {
        ok: true,
        id,
        site: places[id],
        lost: before.placed - after.placed,
        products,
        alternative: summary(after),
      }
    },
  )
  if (!peer)
    add(
      'set_delay',
      'Change departure offset and replan this tab only. No contacts or reservations.',
      { delay },
      ['delay'],
      ({ delay }) => {
        const d = read()
        d.delay = delay
        replace(d)
        return { ok: true, departure: clock(delay), optimal: summary(solve(d).best), products }
      },
      'irreversible',
    )
}
export const registerActions = (actions) => register(actions, read)
