import { prepareReceipt } from './receipt.js'
export { prepareReceipt }
import { validate, solve, total, hhmm } from './solver.js'
import { sample, minutes } from './format.js'
const prefix = 'cratewise:v2:'
const key = (id) => prefix + 'run:' + id
const active = prefix + 'active'
const clone = structuredClone
function fresh(shift, demo = false) {
  validate(shift)
  return {
    id: crypto.randomUUID(),
    revision: 1,
    saved: false,
    demo,
    shift: clone(shift),
    initial: clone(shift),
    issued: null,
    history: [],
    closed: false,
  }
}
function load(id) {
  const record = JSON.parse(localStorage.getItem(key(id)))
  if (!record || record.id !== id || !record.saved) throw Error('Cannot open this saved run.')
  validate(record.shift)
  return record
}
function hydrate() {
  try {
    const id = localStorage.getItem(active)
    if (id) return load(id)
  } catch {}
  return fresh(sample(), true)
}
let run =
  typeof location !== 'undefined' && location.pathname.endsWith('action-bridge.html')
    ? fresh(sample(), true)
    : hydrate()
export const read = () => clone(run.shift)
export const status = () => clone(run)
function update(next, changed = true) {
  if (changed && run.saved) {
    const stored = load(run.id)
    if (stored.revision !== run.revision)
      throw Error('Another tab has changed this run. Reload before continuing.')
  }
  next.revision += changed ? 1 : 0
  next.updated = new Date().toISOString()
  if (next.saved) {
    localStorage.setItem(key(next.id), JSON.stringify(next))
    localStorage.setItem(active, next.id)
  } else
    try {
      localStorage.removeItem(active)
    } catch {}
  run = next
  window.dispatchEvent(new Event('shiftchange'))
}
export function runs() {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(prefix + 'run:'))
    .map((k) => load(k.slice((prefix + 'run:').length)))
    .sort((a, b) => b.updated.localeCompare(a.updated))
}
export function activate(id) {
  const next = load(id)
  localStorage.setItem(active, id)
  run = next
  window.dispatchEvent(new Event('shiftchange'))
}
export function erase(id) {
  localStorage.removeItem(key(id))
  if (run.id === id) update(fresh(sample(), true), false)
}
export function start(d = sample(), demo = true) {
  update(fresh(d, demo), false)
}
export function save() {
  update({ ...run, saved: true })
}
export function replace(d, custom = false) {
  if (run.closed || run.issued || run.live)
    throw Error('This run is locked. Review the active handoff first.')
  validate(d)
  if (
    run.history.length &&
    (d.delay < run.shift.delay || JSON.stringify(d.supply) !== JSON.stringify(run.shift.supply))
  )
    throw Error('Recorded crates and times cannot be rolled back.')
  update({
    ...run,
    demo: custom ? false : run.demo,
    shift: clone(d),
    initial: run.history.length ? run.initial : clone(d),
  })
}
export function issue(mode) {
  if (run.closed || run.issued || run.live)
    throw Error('An active driver file or closed run cannot be replaced.')
  const d = read(),
    plan = solve(d)[mode]
  if (!plan?.drops.length) throw Error('No feasible stops.')
  const ticket = {
    id: crypto.randomUUID(),
    run: run.id,
    revision: run.revision + 1,
    title: d.title,
    date: d.date,
    demo: run.demo,
    mode,
    products: d.names,
    start: d.start,
    depart: hhmm(d.start + d.delay),
    pickup: d.locations[0],
    load: d.supply,
    leftover: plan.leftover,
    stops: plan.drops.map((p) => ({
      ...p,
      place: d.locations[p.id],
      closes: hhmm(d.start + d.sites[p.id - 1].close),
      opens: hhmm(d.start + d.sites[p.id - 1].open),
    })),
  }
  update({ ...run, saved: true, issued: ticket })
  return ticket
}
export function revoke() {
  if (!run.issued) throw Error('No driver file is active.')
  update({ ...run, issued: null })
}
export function closeRun() {
  if (run.issued) throw Error('Import the active driver report first.')
  update({ ...run, saved: true, closed: true })
}
export function confirm(receipt) {
  update(prepareReceipt(run, receipt))
}
export const totals = (r) => r.initial.supply.map((n, k) => n - r.shift.supply[k])

export function syncLive(snapshot, active = true) {
  const next = {
    id: snapshot.id,
    revision: snapshot.version,
    saved: true,
    demo: snapshot.demo,
    shift: snapshot.shift,
    initial: snapshot.initial,
    issued: null,
    history: snapshot.history,
    closed: snapshot.closed,
    live: active,
    fieldEvents: snapshot.events,
  }
  validate(next.shift)
  const previous = localStorage.getItem(key(next.id))
  if (previous && JSON.parse(previous).revision > next.revision)
    throw Error('Newer report exists on this device.')
  update(next, false)
}
export function recover() {
  update({ ...run, live: false })
}
