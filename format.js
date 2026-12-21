import { defaults, places, products, travel, validate, hhmm } from './solver.js'
export const safe = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const today = () => {
  const d = new Date()
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export function minutes(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
    throw Error('Use 24-hour times like 09:15 on a single day.')
  return +value.slice(0, 2) * 60 + +value.slice(3)
}
function text(x, label, max = 64, optional = false) {
  if (
    typeof x !== 'string' ||
    (!optional && !x.trim()) ||
    x.length > max ||
    /[\x00-\x1F<>]/.test(x) ||
    /^[=+@-]/.test(x.trim())
  )
    throw Error('Check ' + label + '. Use plain text up to ' + max + ' characters.')
  return x.trim()
}
function point(p) {
  if (
    !Number.isFinite(p.lat) ||
    Math.abs(p.lat) > 90 ||
    !Number.isFinite(p.lon) ||
    Math.abs(p.lon) > 180
  )
    throw Error('Every location needs valid latitude and longitude.')
  return {
    name: text(p.name, 'location name'),
    address: text(p.address ?? '', 'address', 150, true),
    lat: p.lat,
    lon: p.lon,
  }
}
export function estimate(locations, speed = 25) {
  const r = Math.PI / 180
  return locations.map((a, i) =>
    locations.map((b, j) => {
      const h =
        Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
        Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((a.lon - b.lon) * r) / 2) ** 2
      return i === j
        ? 0
        : Math.max(1, Math.ceil((60 * 1.35 * 12742 * Math.asin(Math.min(1, Math.sqrt(h)))) / speed))
    }),
  )
}
export function parseRun(input) {
  if (
    !input ||
    input.schema !== 'cratewise/2' ||
    !Array.isArray(input.crops) ||
    !Array.isArray(input.recipients) ||
    !input.depot ||
    !input.recipients.length ||
    input.recipients.length > 6 ||
    !input.crops.length ||
    input.crops.length > 6
  )
    throw Error('Use the Cratewise v2 template. Include a depot, 1–6 crops and 1–6 recipients.')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
    !Number.isFinite(Date.parse(input.date)) ||
    new Date(input.date).toISOString().slice(0, 10) !== input.date
  )
    throw Error('Choose a valid service date.')
  const start = minutes(input.release)
  const locations = [point(input.depot), ...input.recipients.map(point)]
  const names = input.crops.map((p) => text(p.name, 'crop name', 32))
  for (const list of [names, locations.map((p) => p.name)])
    if (new Set(list.map((n) => n.toLowerCase())).size !== list.length)
      throw Error('Each crop and each location needs a distinct name.')
  const data = {
    title: text(input.title, 'run title'),
    date: input.date,
    start,
    delay: input.delay ?? 0,
    locations,
    names,
    supply: input.crops.map((p) => p.crates),
    estimated: input.driveMinutes == null,
    matrix: input.driveMinutes ?? estimate(locations),
    sites: input.recipients.map((s) => ({
      capacity: s.capacity,
      service: s.service,
      open: minutes(s.opens) - start,
      close: minutes(s.closes) - start,
      accepts: s.accepts,
    })),
  }
  if (
    !Array.isArray(data.matrix) ||
    data.sites.some((s) => !Number.isInteger(s.service) || s.close <= s.open || s.close < 0)
  )
    throw Error(
      'Provide valid service minutes, closing times after release and opening, and a drive matrix or null.',
    )
  validate(data)
  return data
}
export function asInput(d) {
  return {
    schema: 'cratewise/2',
    title: d.title,
    date: d.date,
    release: hhmm(d.start),
    delay: d.delay,
    depot: d.locations[0],
    crops: d.names.map((name, i) => ({ name, crates: d.supply[i] })),
    recipients: d.sites.map((s, i) => ({
      ...d.locations[i + 1],
      capacity: s.capacity,
      opens: hhmm(d.start + s.open),
      closes: hhmm(d.start + s.close),
      service: s.service,
      accepts: s.accepts,
    })),
    driveMinutes: d.estimated ? null : d.matrix,
  }
}
// Coordinates from the frozen Seattle directory. Receiver names, assignments,
// rates and travel times are fictional and carry no operational authorization.
const coords = [
  [47.6089, -122.3421],
  [47.596, -122.3254],
  [47.6207, -122.3321],
  [47.5805, -122.3114],
  [47.6083, -122.2958],
]
export function sample() {
  return parseRun({
    schema: 'cratewise/2',
    date: today(),
    title: 'Seattle market run',
    release: '15:00',
    depot: { name: places[0], lat: coords[0][0], lon: coords[0][1] },
    crops: products.map((name, k) => ({ name, crates: defaults.supply[k] })),
    recipients: defaults.sites.map((s, i) => ({
      name: places[i + 1],
      lat: coords[i + 1][0],
      lon: coords[i + 1][1],
      opens: '15:00',
      closes: hhmm(900 + s.close),
      accepts: [...s.accepts],
      service: 4,
      capacity: s.capacity,
    })),
    driveMinutes: structuredClone(travel),
  })
}
const columns = [
  'title',
  'date',
  'name',
  'address',
  'latitude',
  'longitude',
  'opens',
  'closes',
  'capacity',
  'service',
  'crops',
  'drive_minutes',
  'delay',
]
export function asCSV(input) {
  const row = (p, fields, i) => [
    input.title,
    input.date,
    p.name,
    p.address ?? '',
    p.lat,
    p.lon,
    ...fields,
    input.driveMinutes?.[i].join('|') ?? '',
    input.delay ?? 0,
  ]
  const rows = [
    columns,
    row(input.depot, [input.release, '', '', '', JSON.stringify(input.crops)], 0),
    ...input.recipients.map((p, i) =>
      row(p, [p.opens, p.closes, p.capacity, p.service, p.accepts.map((v) => +v).join('|')], i + 1),
    ),
  ]
  return (
    rows.map((r) => r.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(',')).join('\r\n') +
    '\r\n'
  )
}
function splitCSV(raw) {
  let rows = [],
    row = [],
    cell = '',
    quoted = false
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]
    if (c === '"') {
      if (quoted && raw[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (c === ',' || c === '\n' || c === '\r')) {
      row.push(cell.trim())
      cell = ''
      if (c !== ',') {
        if (row.some(Boolean)) rows.push(row)
        row = []
        if (c === '\r' && raw[i + 1] === '\n') i++
      }
    } else cell += c
  }
  if (quoted) throw Error('CSV contains an unclosed quote.')
  if (row.length || cell) rows.push([...row, cell.trim()])
  return rows
}
export function importInput(raw) {
  const body = raw.replace(/^\uFEFF/, '').trim()
  if (body.startsWith('{')) return parseRun(JSON.parse(body))
  const [header, ...rows] = splitCSV(body)
  if (
    header?.join() !== columns.join() ||
    rows.length < 2 ||
    rows.length > 7 ||
    rows.some((r) => r.length !== columns.length)
  )
    throw Error('Check the CSV header and column counts against the template.')
  const num = (v) => (v.trim() ? Number(v) : NaN)
  const location = (r) => ({ name: r[2], address: r[3], lat: num(r[4]), lon: num(r[5]) })
  const first = rows[0]
  if (rows.some((r) => r[0] !== first[0] || r[1] !== first[1] || r[12] !== first[12]))
    throw Error('Use the same title, date and delay for all rows.')
  return parseRun({
    schema: 'cratewise/2',
    title: first[0],
    date: first[1],
    delay: num(first[12]),
    release: first[6],
    depot: location(first),
    crops: JSON.parse(first[10]),
    driveMinutes: rows.some((r) => r[11]) ? rows.map((r) => r[11].split('|').map(num)) : null,
    recipients: rows
      .slice(1)
      .map((r) => ({
        ...location(r),
        opens: r[6],
        closes: r[7],
        capacity: num(r[8]),
        service: num(r[9]),
        accepts: r[10].split('|').map((v) => (v === '1' ? true : v === '0' ? false : null)),
      })),
  })
}
export function download(name, data, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 15000)
}
