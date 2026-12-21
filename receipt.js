import { minutes } from './format.js'
import { total, validate } from './solver.js'
const clone = structuredClone
export function prepareReceipt(record, receipt) {
  const t = record.issued
  if (
    !t ||
    receipt?.schema !== 'cratewise-return/2' ||
    receipt.ticket !== t.id ||
    receipt.run !== t.run ||
    receipt.revision !== t.revision
  )
    throw Error('This report is for another handoff, has already been applied or was revoked.')
  if (
    !Array.isArray(receipt.visits) ||
    !receipt.visits.length ||
    receipt.visits.length > t.stops.length
  )
    throw Error('Report at least one stop in the issued order.')
  const d = clone(record.shift),
    rows = []
  let last = minutes(receipt.pickup)
  if (last < d.start) throw Error('Pickup cannot precede release.')
  const seen = new Set()
  for (const [i, v] of receipt.visits.entries()) {
    const p = t.stops[i]
    if (!v || v.id !== p.id || seen.has(p.id))
      throw Error('Stops must match the issued route in order.')
    seen.add(v.id)
    const at = minutes(v.time)
    if (at <= last) throw Error('Completion times must increase on the same day.')
    last = at
    if (
      !Array.isArray(v.accepted) ||
      v.accepted.length !== p.load.length ||
      !v.accepted.every((n, k) => Number.isInteger(n) && n >= 0 && n <= p.load[k])
    )
      throw Error('Accepted quantities must be whole crates within the planned drop.')
    const accepted = total(v.accepted),
      planned = total(p.load)
    const reason = accepted === planned ? '' : v.reason
    if (accepted < planned && !['Closed', 'No room', 'Product declined', 'Other'].includes(reason))
      throw Error('Missing or invalid refusal reason.')
    v.accepted.forEach((n, k) => (d.supply[k] -= n))
    rows.push({
      place: p.place.name,
      time: v.time,
      planned: p.load,
      accepted: v.accepted,
      reason,
      late: at > minutes(p.closes),
      early: at < minutes(p.opens),
      outcome: accepted === planned ? 'Delivered' : accepted ? 'Partial' : 'Refused',
    })
  }
  const origin = receipt.visits.at(-1).id
  const remaining = d.sites.map((_, i) => i + 1).filter((i) => !seen.has(i))
  const idx = [origin, ...remaining]
  d.matrix = idx.map((i) => idx.map((j) => d.matrix[i][j]))
  d.locations = idx.map((i) => d.locations[i])
  d.sites = remaining.map((i) => d.sites[i - 1])
  d.delay = last - d.start
  validate(d)
  const log = {
    ticket: t.id,
    mode: t.mode,
    pickup: receipt.pickup,
    origin: t.pickup.name,
    startingLoad: t.load,
    visits: rows,
    remaining: d.supply,
  }
  return {
    ...record,
    closed: total(d.supply) === 0,
    history: [...record.history, log],
    issued: null,
    shift: d,
  }
}
