const randomUUID = () => crypto.randomUUID()
import { parseRun, sample, asInput, minutes } from './format.js'
import { prepareReceipt } from './receipt.js'
import { solve, total, hhmm } from './solver.js'

const fail = (message, status = 400) => {
  const e = Error(message)
  e.status = status
  throw e
}
const secret = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  )
const at = (s, n) => hhmm(s.shift.start + n)
const next = (s) => solve(s.shift).best.drops[0]
function leg(s, p) {
  if (!p) return null
  const d = s.shift,
    i = p.id
  return {
    id: i,
    key: s.keys[i - 1],
    place: d.locations[i],
    load: p.load,
    arrival: at(s, p.arrive),
    finish: at(s, p.finish),
    opens: at(s, d.sites[i - 1].open),
    closes: at(s, d.sites[i - 1].close),
  }
}
function exercise() {
  const r = asInput(sample())
  r.title = 'Eight crates of blueberries'
  r.crops = [{ name: 'Blueberries', crates: 8 }]
  r.recipients = [r.recipients[1], r.recipients[2], r.recipients[3]].map((p, i) => ({
    ...p,
    capacity: [8, 5, 8][i],
    accepts: [true],
  }))
  r.driveMinutes = [
    [0, 10, 12, 17],
    [10, 0, 11, 8],
    [12, 11, 0, 8],
    [17, 8, 8, 0],
  ]
  return parseRun(r)
}
function make(spec, practice) {
  const d = practice ? exercise() : parseRun(spec)
  if (!total(d.supply) || !solve(d).best.placed)
    fail('Load the van and plan at least one feasible drop first.')
  const s = {
    id: randomUUID(),
    demo: practice,
    shift: d,
    initial: structuredClone(d),
    version: 1,
    history: [],
    keys: d.sites.map(() => randomUUID()),
    events: [],
    closed: false,
    approved: null,
    departed: null,
  }
  if (practice) {
    s.approved = leg(s, next(s))
    s.departed = at(s, d.delay)
    s.events.push('Practice starts with the van en route to Hilltop Kitchen.')
  } else s.events.push('Run opened. Review the first proposed drop.')
  return s
}
function recipientChange(s, key, b) {
  const i = s.keys.indexOf(key)
  if (i < 0) fail('This visit is already recorded.', 409)
  if (!Number.isInteger(b.capacity) || b.capacity < 0 || b.capacity > 500)
    fail('Enter zero to 500 crates.')
  const site = s.shift.sites[i]
  if (site.capacity === b.capacity) fail('This capacity is already on file.')
  site.capacity = b.capacity
  s.events.push(
    s.shift.locations[i + 1].name +
      (b.capacity ? ' can take ' + b.capacity + ' crates.' : ' reported closed.'),
  )
  // A moving van keeps its assigned destination until a driver reports a stop.
  if (!s.departed) s.approved = null
}
function approve(s, b) {
  if (s.departed) fail('Wait for the parked driver to report.', 409)
  const t = minutes(b.time) - s.shift.start
  if (t < s.shift.delay) fail('Start time cannot move backwards.')
  const proposed = solve({ ...s.shift, delay: t }).best.drops[0]
  if (
    !proposed ||
    s.keys[proposed.id - 1] !== b.key ||
    JSON.stringify(proposed.load) !== JSON.stringify(b.load)
  )
    fail('Recheck the plan before sending.', 409)
  s.shift.delay = t
  s.approved = leg(s, proposed)
  s.events.push(
    'Dispatch approved ' + s.approved.place.name + ' for ' + total(proposed.load) + ' crates.',
  )
}
function depart(s, b) {
  if (!s.approved || s.departed) fail('No open assignment.', 409)
  const when = minutes(b.time)
  if (when < s.shift.start + s.shift.delay) fail('Departure is before this plan.')
  const n = s.approved.id,
    site = s.shift.sites[n - 1]
  const arrival = when + s.shift.matrix[0][n],
    finish = Math.max(s.shift.start + site.open, arrival) + site.service
  if (finish > s.shift.start + site.close)
    fail('This drop no longer fits. Ask dispatch to update the departure time.')
  s.approved.arrival = hhmm(arrival)
  s.approved.finish = hhmm(finish)
  s.departed = b.time
  s.events.push('Van left ' + s.shift.locations[0].name + ' at ' + b.time + '.')
}
function deliver(s, b) {
  if (!s.departed || !s.approved) fail('The driver has no active trip.', 409)
  const t = {
    id: randomUUID(),
    run: s.id,
    revision: s.version,
    mode: 'live',
    pickup: s.shift.locations[0],
    load: s.shift.supply,
    stops: [s.approved],
  }
  const receipt = {
    schema: 'cratewise-return/2',
    ticket: t.id,
    run: s.id,
    revision: s.version,
    pickup: s.departed,
    visits: [{ id: s.approved.id, accepted: b.accepted, time: b.time, reason: b.reason }],
  }
  const step = prepareReceipt({ issued: t, shift: s.shift, history: s.history }, receipt)
  const v = step.history.at(-1).visits[0]
  s.keys.splice(s.approved.id - 1, 1)
  s.history = step.history
  s.shift = step.shift
  s.closed = step.closed
  s.events.push(
    v.place +
      ' accepted ' +
      total(v.accepted) +
      ' of ' +
      total(v.planned) +
      ' at ' +
      v.time +
      (v.reason ? ' · ' + v.reason : '') +
      '.',
  )
  s.approved = null
  s.departed = null
}
function view(s, role, key, expires) {
  const d = s.shift
  const common = { role, version: s.version, expires, demo: s.demo, closed: s.closed, date: d.date }
  if (role === 'pantry') {
    const i = s.keys.indexOf(key)
    if (i < 0) return { ...common, done: true }
    const p = d.sites[i]
    return {
      ...common,
      site: d.locations[i + 1].name,
      capacity: p.capacity,
      opens: at(s, p.open),
      closes: at(s, p.close),
      crops: d.names.filter((_, k) => p.accepts[k]),
      incoming:
        s.approved?.key === key ? { arrival: s.approved.arrival, count: total(s.approved.load) } : null,
    }
  }
  const active = s.approved
  if (role === 'driver') {
    return {
      ...common,
      products: d.names,
      remaining: d.supply,
      origin: d.locations[0],
      depart: at(s, d.delay),
      departed: s.departed,
      assignment: active
        ? {
            name: active.place.name,
            address: active.place.address,
            lat: active.place.lat,
            lon: active.place.lon,
            arrival: active.arrival,
            finish: active.finish,
            closes: active.closes,
            opens: active.opens,
            load: active.load,
            capacity: d.sites[active.id - 1].capacity,
          }
        : null,
    }
  }
  return { ...common, ...s, proposed: leg(s, next(s)) }
}
// Volatile one-run credentials. Each role reads only its projection. Calls
// are serialized by one event loop, with an optimistic version check.
export function createHub(base, ttl = 90 * 60 * 1000) {
  const rooms = new Map(),
    tokens = new Map()
  function remove(room) {
    rooms.delete(room.s.id)
    for (const t of room.roles.values()) tokens.delete(t)
  }
  function sweep() {
    for (const room of rooms.values()) if (room.expires <= Date.now()) remove(room)
  }
  function add(room, role, key = '') {
    const token = secret()
    const slot = role + key
    tokens.delete(room.roles.get(slot))
    room.roles.set(slot, token)
    tokens.set(token, { room, role, key })
    return token
  }
  function join(room, role, key) {
    return base + '/field.html#' + room.roles.get(role + key)
  }
  function act(b, local) {
    sweep()
    if (b.op === 'create') {
      if (!local) fail('Only dispatch can open a run.', 403)
      if (rooms.size >= 30) fail('Close unused sessions before starting another.', 429)
      const s = make(b.spec, b.practice === true)
      const room = { s, expires: Date.now() + ttl, roles: new Map() }
      rooms.set(s.id, room)
      const token = add(room, 'dispatch')
      add(room, 'driver')
      for (const k of s.keys) add(room, 'pantry', k)
      return { token, id: s.id }
    }
    const auth = tokens.get(b.token)
    if (!auth) fail('This link is invalid, revoked or expired.', 401)
    const { room, role, key } = auth,
      s = room.s
    if (role === 'dispatch' && !local) fail('Dispatch controls are local only.', 403)
    if (b.op === 'end' && role === 'dispatch') {
      if (s.version !== b.version) fail('A new report arrived. Review it first.', 409)
      const final = view(s, role, key, room.expires)
      remove(room)
      return final
    }
    if (b.op === 'links' && role === 'dispatch') {
      if (!['pantry', 'driver'].includes(b.for) || (b.for === 'pantry' && !s.keys.includes(b.key)))
        fail('Unknown role or site.')
      const id = b.for === 'driver' ? '' : b.key
      if (b.rotate === true) add(room, b.for, id)
      return { url: join(room, b.for, id), expires: room.expires }
    }
    if (b.op !== 'read') {
      if (s.closed || b.version !== s.version)
        fail('This run changed. Review the latest state and retry.', 409)
      if (s.version >= 300) fail('Session action limit reached. End the run to export.', 429)
      const action = {
        dispatch: { approve },
        pantry: { capacity: (s, b) => recipientChange(s, key, b) },
        driver: { depart, deliver },
      }[role]
      if (!Object.hasOwn(action, b.op)) fail('This role cannot perform that action.', 403)
      action[b.op](s, b)
      s.version++
    }
    return view(s, role, key, room.expires)
  }
  // An on-device exercise can resume in the same tab after a reload.
  // Node uses only act and sweep. No role can call these methods via the API.
  function resume(saved) {
    if (!saved || saved.expires <= Date.now()) return
    const room = { s: saved.s, expires: saved.expires, roles: new Map(saved.roles) }
    rooms.set(room.s.id, room)
    for (const [slot, t] of room.roles) {
      const pantry = slot.startsWith('pantry')
      tokens.set(t, { room, role: pantry ? 'pantry' : slot, key: pantry ? slot.slice(6) : '' })
    }
  }
  function checkpoint() {
    const room = rooms.values().next().value
    return room ? { s: room.s, expires: room.expires, roles: [...room.roles] } : null
  }
  return { act, sweep, resume, checkpoint }
}
