import { boot } from './runtime/index.js'
import { defaults, solve, total, clock, places, products, explain, travel } from './solver.js'
import { read, replace } from './state.js'
import { map, crop, icon } from './art.js'
import { audit } from './audit.js'

const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]
const panel = $('#panel')
let mode = 'best',
  shift,
  routes,
  plan,
  timeout
function notify(msg) {
  $('#toast').textContent = msg
  $('#toast').hidden = false
  clearTimeout(timeout)
  timeout = setTimeout(() => ($('#toast').hidden = true), 3500)
}
function modal(title, html) {
  $('#toast').hidden = true
  $('#modal-title').textContent = title
  $('#contents').innerHTML = html
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
function qty(n) {
  return n + ' crate' + (n === 1 ? '' : 's')
}
function contents(load) {
  return load
    .map((n, i) => (n ? n + ' ' + products[i].toLowerCase() : ''))
    .filter(Boolean)
    .join(' · ')
}
function dropList(p, detail = false) {
  return (
    p.drops
      .map((d, i) => {
        const hint = explain(shift, p, d.id)
        const warn = shift.sites[d.id - 1].close - d.finish <= 5
        return (
          '<div class="stop"><span class="dot">' +
          (i + 1) +
          '</span><div><div class="pair"><strong>' +
          places[d.id] +
          '</strong><b>' +
          clock(d.arrive) +
          '</b></div>' +
          '<div class="load">' +
          contents(d.load) +
          '</div><div class="pair"><span class="small">' +
          qty(total(d.load)) +
          (detail ? ' · Finish ' + clock(d.finish) : '') +
          '</span><span class="' +
          (warn ? 'warning' : 'small') +
          '">' +
          hint +
          '</span></div></div></div>'
        )
      })
      .join('') || '<p>No drops fit. Check your supply, delay and pantry settings.</p>'
  )
}
function draw() {
  shift = read()
  routes = solve(shift)
  plan = routes[mode]
  const n = total(shift.supply)
  const left = total(plan.leftover)
  const extra = routes.best.placed - routes.nearest.placed
  const driving = routes.best.drive - routes.nearest.drive
  $('#pickup').innerHTML =
    icon('pin') +
    places[0] +
    ' <span>·</span> ' +
    clock(shift.delay) +
    ' departure <span>·</span> 1 van'
  $('#city').innerHTML = map(plan)
  $('#cargo').innerHTML =
    '<div class="amount"><strong>' +
    plan.placed +
    '<em> / ' +
    n +
    '</em></strong><div>Crates placed</div></div>' +
    products
      .map(
        (p, i) =>
          '<div class="crop">' +
          crop(i) +
          '<div><strong>' +
          (shift.supply[i] - plan.leftover[i]) +
          '<em> / ' +
          shift.supply[i] +
          '</em></strong><div>' +
          p +
          '</div></div></div>',
      )
      .join('')
  $('#order').innerHTML =
    '<div class="pair"><h2>Delivery order</h2><span class="count">' +
    plan.drops.length +
    ' stop' +
    (plan.drops.length === 1 ? '' : 's') +
    '</span></div>' +
    '<div class="sub">' +
    icon('van') +
    plan.drive +
    ' min driving ' +
    icon('clock') +
    'Finish ' +
    clock(plan.finish) +
    '</div>' +
    '<div class="drops">' +
    dropList(plan) +
    '</div>' +
    (left ? '<div class="leftover">Unplaced · ' + contents(plan.leftover) + '</div>' : '')
  $('#insight').innerHTML =
    icon('info') +
    '<div><b>' +
    (extra
      ? qty(extra) + ' more with best coverage.'
      : 'Both routes place the same number of crates.') +
    '</b> ' +
    (driving === 0
      ? 'Driving time is the same.'
      : 'Best coverage takes ' +
        Math.abs(driving) +
        ' minutes ' +
        (driving > 0 ? 'more' : 'less') +
        ' driving than nearest first.') +
    '</div><button class="bare" id="why">See why ' +
    icon('arrow') +
    '</button>'
  $('#why').onclick = compare
  $$('[data-plan]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.plan === mode)))
  $('#sheet').disabled = !plan.drops.length
}
function inspect(id) {
  if (!id) return edit()
  const site = shift.sites[id - 1]
  const drop = plan.drops.find((d) => d.id === id)
  const crops = products.filter((_, k) => site.accepts[k])
  modal(
    places[id],
    '<p>' +
      qty(site.capacity) +
      ' capacity · Closes ' +
      clock(site.close) +
      '</p><h3>Accepts</h3><p>' +
      (crops.join(', ') || 'No produce') +
      '</p><h3>Current plan</h3><p>' +
      (drop
        ? clock(drop.arrive) + ' to ' + clock(drop.finish) + '<br>' + contents(drop.load) + '<br>'
        : '') +
      explain(shift, plan, id) +
      '.</p><p>' +
      travel[0][id] +
      ' minutes direct from the market.</p><button class="action" id="change">Edit shift</button>',
  )
  $('#change').onclick = edit
}
function compare() {
  const { nearest, best, checked } = routes
  const missed = best.drops.filter((d) => !nearest.drops.some((n) => n.id === d.id))
  modal(
    'Compare routes',
    '<p>Best coverage tries every feasible order, places as many crates as possible, then breaks ties by earliest finish. Nearest first drives to the closest useful open stop. Both can reassign crates between stops.</p>' +
      '<div class="comparison">' +
      [best, nearest]
        .map(
          (p, i) =>
            '<section><h3>' +
            (i ? 'Nearest first' : 'Best coverage') +
            '</h3><h2>' +
            qty(p.placed) +
            '</h2><p>' +
            p.drive +
            ' min drive · Ends ' +
            clock(p.finish) +
            '</p><p>' +
            (p.drops.map((d) => places[d.id]).join(' → ') || 'No stops') +
            '</p><b>Unplaced</b><p>' +
            (contents(p.leftover) || 'None') +
            '</p></section>',
        )
        .join('') +
      '</div>' +
      missed
        .map(
          (d) =>
            '<p><b>' +
            places[d.id] +
            '</b> closes at ' +
            clock(shift.sites[d.id - 1].close) +
            '. Best coverage finishes this drop at ' +
            clock(d.finish) +
            ' and places ' +
            qty(total(d.load)) +
            ' there.</p>',
        )
        .join('') +
      '<p>' +
      checked +
      ' feasible orders checked, including staying at the market. Each drop takes four minutes.</p>',
  )
}
function edit() {
  modal(
    'Edit shift',
    '<form id="editform"><h3>Van load · 36 crates maximum</h3><div class="fields">' +
      products
        .map(
          (p, i) =>
            '<label>' +
            p +
            '<input type="number" required name="p' +
            i +
            '" min="0" max="20" value="' +
            shift.supply[i] +
            '"></label>',
        )
        .join('') +
      '</div>' +
      '<label class="delay">Minutes after 3 PM<input type="number" name="delay" required min="0" max="60" value="' +
      shift.delay +
      '"></label><h3>Pantries</h3><p>Set capacity to zero to close a site. Every drop must finish by closing time.</p>' +
      shift.sites
        .map(
          (s, i) =>
            '<fieldset><legend>' +
            places[i + 1] +
            '</legend><div class="fields"><label>Capacity<input required type="number" min="0" max="36" name="c' +
            i +
            '" value="' +
            s.capacity +
            '"></label><label>Closes<input required type="time" min="15:01" max="17:00" name="t' +
            i +
            '" value="' +
            (15 + Math.floor(s.close / 60)) +
            ':' +
            String(s.close % 60).padStart(2, '0') +
            '"></label></div><div class="checks">' +
            products
              .map(
                (p, k) =>
                  '<label><input type="checkbox" name="a' +
                  i +
                  k +
                  '" ' +
                  (s.accepts[k] ? 'checked' : '') +
                  '>' +
                  p +
                  '</label>',
              )
              .join('') +
            '</div></fieldset>',
        )
        .join('') +
      '<div class="sticky"><div role="alert" id="error"></div><button class="action primary">Update route</button></div></form>',
  )
  $('#editform').onsubmit = (e) => {
    e.preventDefault()
    const f = new FormData(e.target)
    const d = {
      delay: Number(f.get('delay')),
      supply: products.map((_, i) => Number(f.get('p' + i))),
      sites: shift.sites.map((s, i) => {
        const [h, m] = f
          .get('t' + i)
          .split(':')
          .map(Number)
        return {
          capacity: Number(f.get('c' + i)),
          close: (h - 15) * 60 + m,
          accepts: products.map((_, k) => f.has('a' + i + k)),
        }
      }),
    }
    try {
      replace(d)
      notify('Shift updated. Best coverage recalculated.')
    } catch (error) {
      $('#error').textContent = error.message
    }
  }
}
function driver() {
  const label = mode === 'best' ? 'Best coverage' : 'Nearest first'
  const brief = {
    exercise: true,
    mode: label,
    pickup: places[0],
    depart: clock(shift.delay),
    products,
    load: shift.supply,
    unplaced: plan.leftover,
    stops: plan.drops.map((d) => ({
      site: places[d.id],
      arrive: clock(d.arrive),
      finish: clock(d.finish),
      closes: clock(shift.sites[d.id - 1].close),
      unload: d.load,
    })),
  }
  modal(
    'Driver sheet',
    '<div class="kicker">' +
      label +
      ' · Sample shift</div><h3>' +
      places[0] +
      ' · ' +
      clock(shift.delay) +
      '</h3><p>Load ' +
      contents(shift.supply) +
      '</p>' +
      dropList(plan, true) +
      '<p>Unplaced · ' +
      (contents(plan.leftover) || 'None') +
      '</p><p>Fictional exercise. No one has been contacted.</p><div class="buttons"><button class="action primary" id="print">Print sheet</button><button class="action" id="json">Save JSON</button></div>',
  )
  $('#print').onclick = () => window.print()
  $('#json').onclick = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(brief, null, 2)], { type: 'application/json' }),
    )
    link.download = 'cratewise-driver-sheet.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
}
async function check() {
  const current = shift
  modal('Pantry closure test', '<p>Checking every active pantry with the local agent network…</p>')
  try {
    const { comparison, closures, steps } = await audit()
    if (shift !== current || !panel.open || $('#modal-title').textContent !== 'Pantry closure test')
      return
    const max = closures[0]?.lost
    const critical = closures.filter((c) => c.lost === max).map((c) => c.site)
    $('#contents').innerHTML =
      '<div class="kicker">Local agents · No API key</div><h3>' +
      (max ? 'Confirm ' + critical.join(' or ') + ' first.' : 'No single closure reduces coverage.') +
      '</h3><p>Best coverage places ' +
      qty(comparison.optimal.placed) +
      '. Each test removes one pantry and finds a new route. Apply a closure to change this tab only.</p>' +
      closures
        .map(
          (c) =>
            '<div class="risk pair"><div><strong>' +
            c.site +
            '</strong><div>' +
            c.alternative.placed +
            ' placed · ' +
            c.lost +
            ' lost</div></div><button class="action" data-close="' +
            c.id +
            '" aria-label="Apply closure of ' +
            c.site +
            '">Apply</button></div>',
        )
        .join('') +
      '<details><summary>Agent activity · ' +
      steps.length +
      ' calls</summary><p>The dispatcher uses a rule-based policy. The route analyst checks the current plan, then the capacity analyst tests each available pantry when there are placements.</p><ol>' +
      steps.map((s) => '<li><code>' + s + '</code></li>').join('') +
      '</ol></details>'
    $$('[data-close]').forEach(
      (b) =>
        (b.onclick = () => {
          const d = read()
          d.sites[Number(b.dataset.close) - 1].capacity = 0
          replace(d)
          notify('Closure applied. Best coverage recalculated.')
          window.scrollTo(0, 0)
        }),
    )
  } catch (error) {
    console.error(error)
    $('#contents').textContent =
      'The agent network could not check closures. Reload the page and try again.'
  }
}
$$('[data-icon]').forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)))
$$('[data-plan]').forEach(
  (b) =>
    (b.onclick = () => {
      mode = b.dataset.plan
      draw()
    }),
)
$('#city').onclick = (e) => {
  const site = e.target.closest('[data-site]')
  if (site) inspect(Number(site.dataset.site))
}
$('#city').onkeydown = (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  }
}
$('#x').onclick = () => panel.close()
$('#local').onclick = $('#audit').onclick = check
$('#latest').onclick = async () => {
  const current = shift
  const title = 'Latest departure'
  modal(title, '<p>Testing departure delays?</p>')
  try {
    const { target, initial, latest, trials, steps } = await audit('delay')
    if (shift !== current || !panel.open || $('#modal-title').textContent !== title) return
    if (!target)
      return modal(
        title,
        '<p>No placements are possible at this departure time. Change the load or reopen a pantry first.</p>',
      )
    modal(
      title,
      '<div class="kicker">Local agents ? No API key</div><h3>' +
        clock(latest) +
        ' ? ' +
        (latest - initial) +
        ' min to spare</h3><p>This is the latest start within the 3?4 PM departure window that still places ' +
        qty(target) +
        ' using best coverage. Driving times are fixed estimates, so leave a buffer.</p>' +
        trials
          .sort((a, b) => a.time.localeCompare(b.time))
          .map(
            (t) =>
              '<div class="risk pair"><b>' +
              t.time +
              '</b><span>' +
              qty(t.placed) +
              ' placed</span></div>',
          )
          .join('') +
        (latest > initial
          ? '<button class="action primary" id="delayStart">Try ' +
            clock(latest) +
            ' departure</button>'
          : '') +
        '<details><summary>Agent activity ? ' +
        steps.length +
        ' calls</summary><p>The route analyst narrows the possible departure window after each comparison.</p><ol>' +
        steps.map((s) => '<li><code>' + s + '</code></li>').join('') +
        '</ol></details>',
    )
    if ($('#delayStart')) $('#delayStart').onclick = () => replace({ ...read(), delay: latest })
  } catch (error) {
    console.error(error)
    $('#contents').textContent = 'Could not calculate a latest departure. Reload the page to retry.'
  }
}
$('#edit').onclick = edit
$('#compare').onclick = compare
$('#sheet').onclick = driver
$('#reset').onclick = () => {
  replace(defaults)
  notify('Sample shift restored.')
}
window.addEventListener('shiftchange', () => {
  mode = 'best'
  draw()
  panel.close()
})
function nav() {
  $$('nav a').forEach((a) =>
    a.setAttribute('aria-current', a.hash === (location.hash || '#dispatch') ? 'page' : 'false'),
  )
}
window.addEventListener('hashchange', nav)
nav()
draw()
try {
  await boot('#agent-app', {
    originUrl: new URL('./', import.meta.url).href,
    sandboxWorkerUrl: new URL('./runtime/sandbox-worker.js', import.meta.url).href,
  })
} catch (err) {
  console.error(err)
  $('#agent-app').textContent = 'Could not load the agent desk. Reload to retry.'
}
