import { places } from './solver.js'
const paths = {
  reset: 'M3 11a9 9 0 1 1 2.6 7M3 4v7h7',
  sliders: 'M4 7h6m4 0h6M4 17h11m4 0h1M10 4v6m6 4v6',
  sheet: 'M7 3h8l4 4v14H5V3h2M9 11h6m-6 5h6M14 3v5h5',
  compare: 'M3 7h17l-4-4M21 17H4l4 4',
  close: 'M5 5l14 14M19 5L5 19',
  network: 'M10 4h4v4h-4zM3 16h5v5H3zM16 16h5v5h-5zM12 8v4M5.5 16v-4h13v4',
  pin: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  van: 'M2 17V5h12v12H8M14 9h4l4 5v3h-2M4 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M16 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M2 17h2m10 0h2',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10M7 5l9 4',
  check: 'M4 12l5 5L20 6',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5',
}
export const icon = (n) =>
  '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[n] + '"/></svg>'
const crops = [
  '<path fill="#ea6344" d="M8 17Q13 10 21 13Q40 7 40 26Q38 42 21 41Q1 41 5 23Z"/><path fill="#bd4830" d="M23 41Q38 36 36 19Q47 39 23 41"/><path fill="#29684e" d="M21 12L17 5L23 7L24 12L33 9L27 15L31 20L22 17L14 21L16 16L9 13Z"/><path fill="#ffa780" d="M10 22Q8 30 11 28L14 22Q13 18 10 22"/>',
  '<g transform="rotate(32 24 24)"><rect x="14" y="2" width="20" height="34" rx="10" fill="#f4bd38"/><path stroke="#df9023" stroke-width="1.5" d="M21 4V35M27 4V35M15 10H33M14 16H34M14 22H34"/><path fill="#589443" d="M22 43Q14 40 10 18Q20 21 26 34L28 44"/><path fill="#27744b" d="M23 41Q21 27 38 14Q36 39 25 44"/></g>',
  '<path fill="#3b8953" d="M20 20Q1 17 5 4Q20 2 20 20M20 20Q22 3 38 6Q33 17 20 20"/>' +
    [
      [14, 25],
      [32, 22],
      [25, 35],
    ]
      .map(
        ([x, y], i) =>
          '<g transform="translate(' +
          x +
          ' ' +
          y +
          ')"><circle r="10.5" fill="' +
          ['#43549b', '#5a75ba', '#354676'][i] +
          '"/><path fill="#afbde6" d="M-4-7L0-5L4-7L3-3L6 0H1L-3 2L-3-2L-6-4Z"/></g>',
      )
      .join(''),
]
export const crop = (i) =>
  '<svg class="fruit" viewBox="0 0 46 46" aria-hidden="true">' + crops[i] + '</svg>'
const points = [
  [118, 176],
  [259, 239],
  [330, 86],
  [472, 304],
  [625, 166],
]
const joints = {
  '0-1': 'H194V239',
  '0-2': 'H193V86',
  '0-3': 'V304',
  '0-4': 'H420V166',
  '1-2': 'V141H414V86',
  '1-3': 'H395V304',
  '1-4': 'H534V166',
  '2-3': 'H470V304',
  '2-4': 'H530V166',
  '3-4': 'H553V166',
}
function street(a, b) {
  const i = Math.min(a, b),
    j = Math.max(a, b)
  return 'M' + points[i] + joints[i + '-' + j] + 'L' + points[j]
}
function district() {
  let seed = 77
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let blocks = '',
    trees = ''
  for (let x = -30; x < 760; x += 56)
    for (let y = -15; y < 450; y += 41) {
      if (random() < 0.08) continue
      const h = 12 + random() * 10
      blocks +=
        '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="46" height="32" rx="4" fill="#e6e7d8"/><path d="M' +
        (x + 5) +
        ' ' +
        (y + 5) +
        'h16v' +
        h +
        'h-16zm21 0h15v10h-15z" fill="#dcdfcf"/>'
    }
  for (const [cx, cy, r] of [
    [51, 28, 96],
    [427, 182, 65],
    [696, 321, 88],
    [195, 359, 61],
    [612, 4, 53],
  ]) {
    trees +=
      '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (r + 9) + '" ry="' + r + '" fill="#cde2bd"/>'
    for (let i = 0; i < 25; i++) {
      const a = random() * 6.28,
        dist = r * random(),
        x = cx + Math.cos(a) * dist,
        y = cy + Math.sin(a) * dist
      trees +=
        '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="' +
        (random() * 5 + 3) +
        '" fill="' +
        (i % 2 ? '#aecf9c' : '#bddaab') +
        '"/>'
    }
  }
  return (
    '<rect width="760" height="400" fill="#f5f4e9"/><g transform="rotate(-13 380 200)">' +
    blocks +
    '</g>' +
    trees +
    '<path d="M510 -20C450 55 622 125 518 194S401 247 355 354L314 440" fill="none" stroke="#b5e0eb" stroke-width="49"/>' +
    '<path d="M510 -20C450 55 622 125 518 194S401 247 355 354L314 440" fill="none" stroke="#a5d5e0" stroke-width="2"/>' +
    '<g fill="none" stroke-linejoin="round" stroke="#fffef7" stroke-width="10"><path d="M-10 176H420M0 86H753M259 400V-10M330 -10V239M-10 239H395M462 166H760M472 304V198M395 304H760M625 400V-10M193 -10V240M85 304H395M259 147H450M555 25V381"/></g>' +
    '<g font-size="11" font-weight="800" fill="#738975" letter-spacing="2.5"><text x="34" y="53">THE GROVE</text><text x="575" y="364">EAST BANK</text><text x="150" y="353">WEST END</text></g>'
  )
}
const base = district()
export function map(plan) {
  let roads = '',
    line = '',
    last = 0
  for (const d of plan.drops) {
    const segment = street(last, d.id)
    roads += segment
    line += segment
    last = d.id
  }
  const markers = points
    .map(([x, y], i) => {
      const order = plan.drops.findIndex((d) => d.id === i) + 1
      const name = places[i],
        w = name.length * 8 + 23
      return (
        '<g transform="translate(' +
        x +
        ' ' +
        y +
        ')" class="marker" role="button" aria-label="Inspect ' +
        name +
        '" data-site="' +
        i +
        '" tabindex="0"><title>' +
        name +
        '</title>' +
        '<rect x="' +
        -w / 2 +
        '" y="20" width="' +
        w +
        '" height="26" rx="7" fill="white" stroke="#bcc9bb"/><text y="38" font-size="14" fill="#153e34">' +
        name +
        '</text>' +
        '<circle r="19" fill="' +
        (!i ? '#f5c84d' : order ? '#16553f' : '#848d82') +
        '" stroke="white" stroke-width="3"/>' +
        (i
          ? '<text y="6" font-size="17" fill="white">' + (order || '–') + '</text>'
          : '<path stroke="#153e34" stroke-width="2.5" fill="none" d="M-10-4h20l-2 12H-8zM-7-4l3-6M7-4l-3-6M-3 0v5M3 0v5"/>') +
        '</g>'
      )
    })
    .join('')
  return (
    '<svg viewBox="0 0 740 390" xmlns="http://www.w3.org/2000/svg" aria-label="Illustrated delivery route">' +
    base +
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    roads +
    '" stroke="white" stroke-width="13"/><path d="' +
    line +
    '" stroke="#287653" stroke-width="7"/><path d="' +
    line +
    '" stroke="#d6f4d9" stroke-width="2.5" stroke-dasharray="3 11"/></g>' +
    '<g text-anchor="middle" font-weight="800">' +
    markers +
    '</g><text x="34" y="375" fill="#536558" font-size="13">Illustrative map</text><g transform="translate(685 43)"><circle r="21" fill="#fff"/><path d="M0-14L8 11L0 6L-8 11Z" fill="#153e34"/></g></svg>'
  )
}
