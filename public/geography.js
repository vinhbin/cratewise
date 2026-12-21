import { safe } from './format.js'
// A single bundled public map, loaded regardless of the run. The URL never
// includes a coordinate, address, crop or recipient. No map tile service.
const context = await fetch(new URL('./seattle.json', import.meta.url), { credentials: 'omit' })
  .then((r) => (r.ok ? r.json() : null))
  .catch(() => null)
export function map(d, plan) {
  const locations = d.locations
  const local =
    context &&
    locations.every((p) => p.lat > 47.48 && p.lat < 47.74 && p.lon > -122.435 && p.lon < -122.225)
  const raw = locations.map((p) => [(p.lon + 122.435) * 100000, (47.74 - p.lat) * 100000])
  const x = raw.map((p) => p[0]),
    y = raw.map((p) => p[1])
  const q = Math.max(0.01, Math.cos((locations[0].lat * Math.PI) / 180))
  const scale = Math.min(
    0.2,
    515 / (q * (Math.max(...x) - Math.min(...x)) || 1),
    238 / (Math.max(...y) - Math.min(...y) || 1),
  )
  const dx = 370 - ((Math.max(...x) + Math.min(...x)) / 2) * q * scale
  const dy = 179 - ((Math.max(...y) + Math.min(...y)) / 2) * scale
  const points = raw.map(([x, y]) => [Math.round(x * q * scale + dx), Math.round(y * scale + dy)])
  const ids = [0, ...plan.drops.map((d) => d.id)]
  const path = ids.map((id) => points[id].join(',')).join(' ')
  let backdrop = '<rect width="740" height="390" fill="url(#grid)"/>'
  if (local)
    backdrop =
      '<g transform="translate(' +
      dx +
      ' ' +
      dy +
      ') scale(' +
      scale * q +
      ' ' +
      scale +
      ')">' +
      '<path fill="#abd6e1" d="' +
      context.water +
      '"/><path stroke="#f8faf3" stroke-width="1.9" vector-effect="non-scaling-stroke" fill="none" d="' +
      context.streets +
      '"/>' +
      '<path stroke="#fefefa" stroke-width="4" vector-effect="non-scaling-stroke" fill="none" d="' +
      context.major +
      '"/></g>'
  const positions = []
  const labels = []
  const markers = points
    .map(([px, py], id) => {
      const order = ids.indexOf(id),
        name = locations[id].name,
        label = name.length > 19 ? name.slice(0, 18) + '…' : name
      const w = label.length * 8 + 24
      let x = px,
        y = py
      for (let j = 1; positions.some(([a, b]) => Math.hypot(x - a, y - b) < 42) && j < 24; j++) {
        x = px + Math.round(47 * Math.ceil(j / 8) * Math.cos(0.785 * j))
        y = Math.min(325, Math.max(40, py + Math.round(47 * Math.ceil(j / 8) * Math.sin(0.785 * j))))
      }
      positions.push([x, y])
      const choices = [
        [x, y + 39],
        [x, y - 39],
        [x + w / 2 + 25, y],
        [x - w / 2 - 25, y],
      ]
      const selected = choices.find(
        ([a, b]) =>
          a - w / 2 > 2 &&
          a + w / 2 < 738 &&
          b > 16 &&
          b < 339 &&
          labels.every(
            ([lx, ly, lw]) => Math.abs(b - ly) > 30 || Math.abs(a - lx) > (w + lw) / 2 + 4,
          ) &&
          points.every(([lx, ly]) => Math.abs(b - ly) > 34 || Math.abs(a - lx) > w / 2 + 20),
      )
      let caption = ''
      if (selected) {
        const [a, b] = selected
        labels.push([a, b, w])
        caption =
          '<rect x="' +
          (a - w / 2) +
          '" y="' +
          (b - 14) +
          '" width="' +
          w +
          '" height="28" rx="7" fill="white" stroke="#ccd7c6"/><text x="' +
          a +
          '" y="' +
          (b + 5) +
          '" font-size="14" fill="#153e34">' +
          safe(label) +
          '</text>'
      }
      return (
        '<g class="marker" role="button" data-site="' +
        id +
        '" aria-label="Inspect ' +
        safe(name) +
        '" tabindex="0"><title>' +
        safe(name) +
        '</title>' +
        '<path d="M' +
        px +
        ',' +
        py +
        ' L' +
        x +
        ',' +
        y +
        '" stroke="#236749" stroke-width="2"/>' +
        caption +
        '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="19" fill="' +
        (id ? (order > 0 ? '#16553f' : '#717f78') : '#f5c84d') +
        '" stroke="white" stroke-width="3"/>' +
        '<text x="' +
        x +
        '" y="' +
        (y + 6) +
        '" fill="' +
        (id ? 'white' : '#153e34') +
        '" font-size="18">' +
        (id ? (order > 0 ? order : '–') : 'P') +
        '</text></g>'
      )
    })
    .join('')
  let arrows = ''
  for (let i = 1; i < ids.length; i++) {
    const [a, b] = points[ids[i - 1]],
      [c, e] = points[ids[i]]
    arrows +=
      '<path transform="translate(' +
      (a + c) / 2 +
      ' ' +
      (b + e) / 2 +
      ') rotate(' +
      (Math.atan2(e - b, c - a) * 180) / Math.PI +
      ')" d="M-5-6L4 0L-5 6" fill="none" stroke="white" stroke-width="3"/>'
  }
  const km = scale > 0.1 ? 0.25 : scale > 0.03 ? 1 : scale > 0.01 ? 3 : 10
  return (
    '<svg viewBox="0 0 740 390" aria-label="North-up geographic plot. Lines show stop order only." xmlns="http://www.w3.org/2000/svg"><defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 40V0H40" stroke="#cad8c4" fill="none"/></pattern></defs><rect width="740" height="390" fill="#dde7d6"/>' +
    backdrop +
    '<polyline points="' +
    path +
    '" fill="none" stroke="white" stroke-width="13" stroke-linejoin="round"/><polyline points="' +
    path +
    '" fill="none" stroke="#247350" stroke-width="8" stroke-linejoin="round"/>' +
    arrows +
    '<g font-weight="800" text-anchor="middle">' +
    markers +
    '</g><g transform="translate(695 39)"><circle r="21" fill="white"/><path d="M0-14L8 11L0 6L-8 11Z" fill="#153e34"/></g>' +
    '<rect y="354" width="740" height="36" fill="#ffffffed"/><text x="24" y="377" fill="#42594b" font-size="14">' +
    (local ? 'Seattle · Census 2024' : 'Coordinate plot') +
    ' · Stop order only</text>' +
    '<text x="510" y="377" font-size="14" fill="#42594b">' +
    km +
    ' km</text><path d="M570 372h' +
    km * 899 * scale +
    '" stroke="#153e34" stroke-width="3"/></svg>'
  )
}
