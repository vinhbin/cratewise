import { safe } from './format.js'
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
