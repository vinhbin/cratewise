import { boot } from './runtime/index.js'
import { solve, total, clock, explain, hhmm } from './solver.js'
import * as store from './state.js'
import { asInput, asCSV, safe, download } from './format.js'
import { openEditor, onboarding } from './editor.js'
import { driverFile } from './driver.js'
import { crop, icon } from './art.js'
import { map } from './geography.js'
import { audit } from './audit.js'
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)]
const panel = $('#panel')
let mode = 'best',
  record,
  d,
  routes,
  plan,
  timer
const qty = (n) => n + ' crate' + (n === 1 ? '' : 's')
const name = (id) => safe(d.locations[id].name)
const time = (n) => clock(n, d.start)
const contents = (a) =>
  a
    .map((n, i) => (n ? n + ' ' + safe(d.names[i].toLowerCase()) : ''))
    .filter(Boolean)
    .join(' · ') || 'None'
const button = (id, label, primary = false) =>
  '<button id="' + id + '" class="action' + (primary ? ' primary' : '') + '">' + label + '</button>'
function notify(msg) {
  $('#toast').textContent = msg
  $('#toast').hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => ($('#toast').hidden = true), 4200)
}
function modal(title, html, wide = false) {
  $('#toast').hidden = true
  $('#modal-title').textContent = title
  $('#contents').innerHTML = html
  panel.classList.toggle('wide', wide)
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
function attempt(cb) {
  try {
    return cb()
  } catch (err) {
    if (panel.open) {
      const p = document.createElement('p')
      p.className = 'leftover'
      p.setAttribute('role', 'alert')
      p.textContent = err.message
      $('#contents').prepend(p)
      panel.scrollTop = 0
    } else notify(err.message)
  }
}
function drops(p) {
  return (
    p.drops
      .map((a, i) => {
        const site = d.sites[a.id - 1],
          deadline = site.close - a.finish
        return (
          '<button class="stop" data-id="' +
          a.id +
          '"><span class="dot">' +
          (i + 1) +
          '</span><span><span class="pair"><strong>' +
          name(a.id) +
          '</strong><b>' +
          time(a.arrive) +
          '</b></span>' +
          '<span class="load">' +
          contents(a.load) +
          '</span><span class="pair"><span class="small">' +
          qty(total(a.load)) +
          '</span><span class="' +
          (deadline <= 5 ? 'warning' : 'small') +
          '">' +
          deadline +
          ' min before close</span></span></span></button>'
        )
      })
      .join('') ||
    '<p class="noStops">' +
      (record.closed
        ? 'Run closed. Review your delivery record.'
        : 'No further drops fit the current load and time windows.') +
      '</p>'
  )
}
function draw() {
  record = store.status()
  d = record.shift
  if (record.issued) mode = record.issued.mode
  routes = solve(d)
  plan = routes[mode]
  const left = total(plan.leftover),
    gain = routes.best.placed - routes.nearest.placed,
    drive = routes.best.drive - routes.nearest.drive
  const started = record.history.length,
    locked = record.issued || record.closed || record.live
  const stage = record.closed
    ? 'Closed'
    : record.issued
      ? 'With driver'
      : started
        ? 'Replanning'
        : 'Planning'
  $('#stage').textContent =
    (record.demo ? 'Sample route' : 'Food rescue') + '  /  ' + d.date + '  /  ' + stage
  $('h1').textContent = d.title
  $('#pickup').innerHTML =
    icon('pin') +
    name(0) +
    ' <span>·</span> ' +
    time(d.delay) +
    ' departure <span>·</span> ' +
    (d.estimated ? 'Estimated drives' : record.demo ? 'Sample drives' : 'Entered drives')
  $('#edit').disabled = !!locked
  $('#edit').innerHTML = icon('sliders') + (started ? 'Adjust stops' : 'Edit run')
  $('#sheet').disabled = !!record.live
  $('#new').disabled = !!record.live
  $('#scenario').hidden = !record.demo || !!record.saved
  $('#pair').hidden = !!locked || !!started || !plan.placed
  $('#sheet').innerHTML =
    icon('sheet') +
    (record.closed
      ? 'View record'
      : record.issued
        ? 'Import report'
        : plan.drops.length
          ? 'Send to driver'
          : 'Review run')
  $('#insight').innerHTML =
    '<div><strong>' +
    (gain ? '+' + gain + ' crates' : 'Same coverage') +
    '</strong><span>Best coverage vs nearest first</span></div>' +
    '<div class="breakdown"><b>' +
    routes.best.placed +
    ' vs ' +
    routes.nearest.placed +
    ' placed</b><span>' +
    routes.best.drive +
    ' vs ' +
    routes.nearest.drive +
    ' min driving</span></div>' +
    '<div><strong>' +
    (drive > 0 ? '+' : '') +
    drive +
    ' min</strong><span>Driving difference</span></div><button class="bare" id="why">Compare ' +
    icon('arrow') +
    '</button>'
  $('#why').onclick = compare
  $('#timeline').innerHTML =
    '<div class="progress">' +
    ['Plan load', 'Driver file', 'Record stops', 'Reconcile']
      .map((s, i) => {
        const step = record.closed ? 4 : record.issued ? 2 : started ? 3 : 0
        return (
          '<span class="' +
          (i < step ? 'done' : i === step ? 'now' : '') +
          '">' +
          (i < step ? icon('check') : i + 1) +
          ' ' +
          s +
          '</span>'
        )
      })
      .join('') +
    '</div>' +
    (started || locked
      ? '<div class="handoff"><div><strong>' +
        total(store.totals(record)) +
        ' delivered</strong> · ' +
        total(d.supply) +
        ' aboard' +
        (record.issued ? ' · File ' + record.issued.id.slice(0, 8) : '') +
        '<p>' +
        (record.issued
          ? 'Return a driver report or download the same file again.'
          : record.closed
            ? 'This run is closed. The delivery record is available locally.'
            : 'Route recalculated from ' +
              name(0) +
              ' at ' +
              time(d.delay) +
              '. Previous stops are excluded.') +
        '</p></div>' +
        button('history', 'View record') +
        '</div>'
      : '')
  if ($('#history')) $('#history').onclick = historyView
  $('#city').innerHTML = map(d, record.closed ? { drops: [] } : plan)
  $('#cargo').innerHTML =
    '<div class="amount"><strong>' +
    (record.closed ? total(store.totals(record)) : plan.placed) +
    '<em> / ' +
    total(record.closed ? record.initial.supply : d.supply) +
    '</em></strong><div>' +
    (record.closed ? 'Delivered' : 'Crates placed') +
    '</div></div>' +
    d.names
      .map(
        (s, i) =>
          '<div class="crop">' +
          (record.demo ? crop(i) : icon('box')) +
          '<div><strong>' +
          (record.closed ? store.totals(record)[i] : d.supply[i] - plan.leftover[i]) +
          '<em> / ' +
          (record.closed ? record.initial.supply[i] : d.supply[i]) +
          '</em></strong><div>' +
          safe(s) +
          '</div></div></div>',
      )
      .join('')
  $('#order').innerHTML = record.closed
    ? '<h2>Delivery record</h2>' + ledger(record.history)
    : '<div class="pair"><h2>Delivery order</h2><span class="count">' +
      plan.drops.length +
      ' stops</span></div>' +
      '<div class="sub">' +
      icon('van') +
      plan.drive +
      ' min driving ' +
      icon('clock') +
      'Finish ' +
      time(plan.finish) +
      '</div>' +
      '<div class="drops">' +
      drops(plan) +
      '</div>' +
      (left ? '<div class="leftover">Unplaced · ' + contents(plan.leftover) + '</div>' : '')
  $('#actions').innerHTML =
    '<div class="buttons">' +
    (record.saved ? '<span class="small">Saved on this device</span>' : button('saveRun', 'Save run')) +
    button('files', 'Export') +
    (record.demo ? button('reset', 'Reset sample') : '') +
    (!locked && started ? button('closeRun', 'Close run') : '') +
    '</div><p>' +
    (record.demo
      ? 'Practice only. Real Seattle coordinates, fictional recipients and timing.'
      : 'Private run. Verify receiving arrangements and directions before departure.') +
    '</p>'
  $('#files').onclick = exportsView
  if (
    record.live &&
    !sessionStorage.getItem('cratewise.live.v2') &&
    !sessionStorage.getItem('cratewise.device.token')
  ) {
    $('#actions .buttons').insertAdjacentHTML('afterbegin', button('recover', 'Recover snapshot'))
    $('#recover').onclick = () => {
      if (
        confirm(
          'Only recover after ending the live server and confirming the last report independently. Other links may still be active. Recover the last saved quantities?',
        )
      )
        attempt(store.recover)
    }
  }
  if ($('#saveRun')) $('#saveRun').onclick = saveView
  if ($('#reset')) $('#reset').onclick = () => store.start()
  if ($('#closeRun')) $('#closeRun').onclick = closeView
  $$('.analysis,#insight,.maphead').forEach((el) => (el.hidden = record.closed))
  $$('[data-plan]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.plan === mode))
    b.disabled = !!locked
  })
  $$('[data-id]').forEach((b) => (b.onclick = () => inspect(Number(b.dataset.id))))
}
function inspect(id) {
  const location = d.locations[id]
  const s = d.sites[id - 1],
    drop = plan.drops.find((a) => a.id === id)
  modal(
    location.name,
    '<p>' +
      safe(location.address) +
      '<br>' +
      location.lat +
      ', ' +
      location.lon +
      '</p>' +
      (id
        ? '<h3>Receiving</h3><p>' +
          time(s.open) +
          ' – ' +
          time(s.close) +
          ' · ' +
          qty(s.capacity) +
          ' capacity · ' +
          s.service +
          ' min service</p><p>Accepts ' +
          (d.names
            .filter((_, k) => s.accepts[k])
            .map(safe)
            .join(', ') || 'nothing') +
          '</p><h3>Current plan</h3><p>' +
          (drop
            ? time(drop.arrive) + ' to ' + time(drop.finish) + ' · ' + contents(drop.load) + '<br>'
            : '') +
          explain(d, plan, id) +
          '.</p>'
        : '<p>Depart ' + time(d.delay) + ' · ' + contents(d.supply) + '</p>') +
      '<h3>Drive times from here</h3>' +
      d.locations
        .map((_, k) => (k === id ? '' : '<p>' + name(k) + ' · ' + d.matrix[id][k] + ' min</p>'))
        .join(''),
  )
}
function compare() {
  modal(
    'Compare routes',
    '<p>Both routes use the same crate allocator. Best coverage tries every feasible order, then breaks ties by earliest finish. Nearest first selects the closest useful next stop.</p><div class="comparison">' +
      [routes.best, routes.nearest]
        .map(
          (p, i) =>
            '<section><h3>' +
            (i ? 'Nearest first' : 'Best coverage') +
            '</h3><h2>' +
            qty(p.placed) +
            '</h2><p>' +
            p.drive +
            ' min driving · Ends ' +
            time(p.finish) +
            '</p><p>' +
            (p.drops.map((a) => name(a.id)).join(' → ') || 'No stops') +
            '</p><b>Unplaced</b><p>' +
            contents(p.leftover) +
            '</p></section>',
        )
        .join('') +
      '</div>' +
      routes.best.drops
        .filter((a) => !routes.nearest.drops.some((b) => a.id === b.id))
        .map(
          (a) =>
            '<p><b>' +
            name(a.id) +
            '</b> closes at ' +
            time(d.sites[a.id - 1].close) +
            '. Best coverage finishes there at ' +
            time(a.finish) +
            ' and places ' +
            qty(total(a.load)) +
            '.</p>',
        )
        .join('') +
      '<p>' +
      routes.checked +
      ' feasible orders checked, including no trip.</p>',
  )
}
function saveView() {
  modal(
    'Save this run?',
    '<p>Save names, coordinates and quantities in this browser on this device. Other users of this browser profile may see them. Delete a saved run from Saved runs. There is no cloud backup.</p>' +
      button('confirmSave', 'Save on this device', true),
  )
  $('#confirmSave').onclick = () => attempt(() => store.save())
}
function exportsView() {
  const current = asInput(d)
  modal(
    'Export run',
    '<p>These files contain private locations and quantities. The record includes the original load, issued route if active and all returned outcomes. Templates contain only the current unvisited stops.</p>' +
      button('report', 'Download full record', true) +
      (d.sites.length
        ? '<div class="buttons">' +
          button('csv', 'Current CSV') +
          button('json', 'Current JSON') +
          '</div>'
        : ''),
  )
  $('#report').onclick = () =>
    download('cratewise-record.json', { ...record, delivered: store.totals(record) })
  if ($('#csv')) {
    $('#csv').onclick = () => download('cratewise-run.csv', asCSV(current), 'text/csv')
    $('#json').onclick = () => download('cratewise-run.json', current)
  }
}
function library() {
  const saved = store.runs()
  modal(
    'Saved runs',
    '<p>These records are stored only in this browser. Opening one replaces the current unsaved draft.</p>' +
      (saved
        .map(
          (r) =>
            '<div class="risk"><strong>' +
            safe(r.shift.title) +
            '</strong><p>' +
            r.shift.date +
            ' · ' +
            (r.closed ? 'Closed' : r.issued ? 'With driver' : 'Planning') +
            ' · ' +
            total(store.totals(r)) +
            ' delivered · ' +
            r.id.slice(0, 8) +
            '</p><div class="buttons"><button class="action" data-open="' +
            r.id +
            '">Open</button><button class="bare" data-erase="' +
            r.id +
            '">Delete</button></div></div>',
        )
        .join('') || '<p>No runs saved yet.</p>') +
      button('sample', 'Load practice run'),
  )
  $$('[data-open]').forEach((b) => (b.onclick = () => attempt(() => store.activate(b.dataset.open))))
  $$('[data-erase]').forEach(
    (b) =>
      (b.onclick = () => {
        if (confirm('Delete this run and its local history? Any driver file will stop matching.'))
          attempt(() => {
            store.erase(b.dataset.erase)
            library()
          })
      }),
  )
  $('#sample').onclick = () => store.start()
}
function ledger(logs) {
  return logs
    .map(
      (h) =>
        '<div class="entry"><h3>' +
        safe(h.origin) +
        ' · ' +
        h.pickup +
        '</h3><span class="small">File ' +
        h.ticket.slice(0, 8) +
        '</span>' +
        h.visits
          .map(
            (v) =>
              '<div class="risk"><div class="pair"><strong>' +
              safe(v.place) +
              '</strong><span>' +
              v.time +
              '</span></div><p>' +
              v.outcome +
              ' · ' +
              total(v.accepted) +
              ' of ' +
              total(v.planned) +
              (v.reason ? ' · ' + safe(v.reason) : '') +
              (v.early || v.late ? ' · Outside window' : '') +
              '</p><div class="small">Accepted · ' +
              contents(v.accepted) +
              '</div></div>',
          )
          .join('') +
        '</div>',
    )
    .join('')
}
function historyView() {
  modal(
    'Delivery record',
    '<h3>' +
      total(store.totals(record)) +
      ' of ' +
      total(record.initial.supply) +
      ' delivered</h3><p>Still aboard · ' +
      contents(d.supply) +
      '</p>' +
      (ledger(record.history) || '<p>No report has been applied yet.</p>') +
      '<div class="buttons">' +
      button('archive', 'Export record') +
      (!record.closed && !record.issued ? button('finish', 'Close run', true) : '') +
      '</div>',
  )
  $('#archive').onclick = exportsView
  if ($('#finish')) $('#finish').onclick = closeView
}
function closeView() {
  modal(
    'Close this run?',
    '<p>Remaining on board · ' +
      contents(d.supply) +
      '. The record keeps this surplus separate from delivered crates. Verify the final disposition separately.</p>' +
      button('end', 'Close and save', true),
  )
  $('#end').onclick = () => attempt(() => store.closeRun())
}
function downloadDriver(ticket) {
  download('driver-' + ticket.id.slice(0, 8) + '.html', driverFile(ticket), 'text/html')
}
function driver() {
  if (record.closed || (!plan.drops.length && !record.issued)) return historyView()
  const ticket = record.issued
  if (ticket) {
    modal(
      'Return driver report',
      '<div class="kicker">Active file ' +
        ticket.id.slice(0, 8) +
        '</div><h3>' +
        safe(ticket.title) +
        '</h3><p>Choose the JSON report from the driver. Review it before updating inventory. A partial report retires this driver file and starts a new plan at the last recorded stop.</p><input id="receipt" type="file" accept=".json"><p id="error" role="alert"></p>' +
        '<div class="buttons">' +
        button('redownload', 'Download driver file') +
        button('cancel', 'Revoke file') +
        '</div><p>The file works offline and cannot receive cancellations. Contact the driver separately before revoking or replacing it.</p>',
    )
    $('#redownload').onclick = () => downloadDriver(ticket)
    $('#cancel').onclick = () => {
      if (
        confirm(
          'Has the driver stopped using this file? Revoking prevents its reports from being applied.',
        )
      )
        attempt(() => store.revoke())
    }
    $('#receipt').onchange = async (e) => {
      const f = e.target.files[0]
      if (!f) return
      try {
        if (f.size > 131072) throw Error('Report too large. Choose the JSON returned by the driver.')
        const receipt = JSON.parse(await f.text())
        if (!e.target.isConnected) return
        const next = store.prepareReceipt(record, receipt),
          latest = next.history.at(-1)
        const remainder = solve(next.shift).best
        modal(
          'Review driver report',
          '<div class="kicker">File ' +
            ticket.id.slice(0, 8) +
            '</div>' +
            ledger([latest]) +
            '<h3>' +
            total(next.shift.supply) +
            ' crates still aboard</h3><p>' +
            contents(next.shift.supply) +
            '</p><p>' +
            (next.closed
              ? 'All crates accounted for. This will close the run.'
              : 'From ' +
                safe(next.shift.locations[0].name) +
                ', ' +
                qty(remainder.placed) +
                ' can still be placed using the remaining sites.') +
            '</p><p>Confirm that the driver has stopped using this file. The report is self-reported and cannot be applied twice.</p>' +
            button('acceptReceipt', next.closed ? 'Apply and close run' : 'Apply and replan', true),
        )
        $('#acceptReceipt').onclick = () =>
          attempt(() => {
            store.confirm(receipt)
            window.scrollTo(0, 0)
            notify('Report applied and saved.')
          })
      } catch (err) {
        if (e.target.isConnected)
          $('#error').textContent =
            err instanceof SyntaxError ? 'Choose a valid driver JSON report.' : err.message
      }
    }
    return
  }
  modal(
    'Driver handoff',
    '<div class="kicker">' +
      (record.demo ? 'Practice only · ' : '') +
      (mode === 'best' ? 'Best coverage' : 'Nearest first') +
      '</div><h3>' +
      name(0) +
      ' · ' +
      time(d.delay) +
      '</h3><p>Load · ' +
      contents(d.supply) +
      '</p><div id="sheetStops">' +
      plan.drops
        .map(
          (a) =>
            '<div class="risk"><strong>' +
            name(a.id) +
            '</strong><div>' +
            time(a.arrive) +
            ' – ' +
            time(a.finish) +
            ' · ' +
            contents(a.load) +
            '</div><div class="small">' +
            safe(d.locations[a.id].address) +
            '</div></div>',
        )
        .join('') +
      '</div><p>Unplaced · ' +
      contents(plan.leftover) +
      '</p><p>Issuing saves this run in this browser and locks the route. Transfer the HTML file privately. The driver opens it in a browser, records each stop offline, then saves a JSON report for you. No message is sent.</p>' +
      '<div class="buttons">' +
      button('issue', 'Issue offline file', true) +
      button('print', 'Print') +
      '</div>',
  )
  $('#issue').onclick = () =>
    attempt(() => {
      const t = store.issue(mode)
      downloadDriver(t)
      notify('Driver file issued. Import the report when it returns.')
    })
  $('#print').onclick = () => window.print()
}
function adjust() {
  modal(
    'Adjust remaining sites',
    '<p>The van load and recorded visits are fixed. Update open capacity and the departure from your last stop.</p><form id="adjust">' +
      '<label>Leave at<input type="time" min="' +
      hhmm(d.start + d.delay) +
      '" required value="' +
      hhmm(d.start + d.delay) +
      '" name="time"></label>' +
      d.sites
        .map(
          (s, i) =>
            '<label>' +
            name(i + 1) +
            ' capacity<input name="c' +
            i +
            '" type="number" required min="0" max="500" value="' +
            s.capacity +
            '"></label>',
        )
        .join('') +
      '<button class="action primary">Update route</button></form>',
  )
  $('#adjust').onsubmit = (e) => {
    e.preventDefault()
    const f = new FormData(e.target),
      next = store.read(),
      [h, m] = f.get('time').split(':').map(Number)
    next.delay = h * 60 + m - next.start
    next.sites.forEach((s, i) => (s.capacity = +f.get('c' + i)))
    attempt(() => store.replace(next))
  }
}
async function check(goal) {
  const current = record
  modal(goal === 'delay' ? 'Latest departure' : 'Closure test', '<p>Running local agents…</p>')
  try {
    const r = await audit(goal)
    if (record !== current || !panel.open || !$('#contents').innerText.includes('Running local agents'))
      return
    const log =
      '<details><summary>Agent activity · ' +
      r.steps.length +
      ' calls</summary><ol>' +
      r.steps.map((s) => '<li><code>' + safe(s) + '</code></li>').join('') +
      '</ol></details>'
    const locked = record.issued || record.closed
    let html = '<div class="kicker">Local agents · No API key</div>'
    if (goal === 'delay') {
      if (!r.target) html += '<p>No placements possible.</p>'
      else
        html +=
          '<h3>' +
          time(r.latest) +
          ' · ' +
          (r.latest - r.initial) +
          ' min to spare</h3><p>Latest start that still places ' +
          qty(r.target) +
          ' with best coverage. Leave a buffer for real driving conditions.</p>' +
          r.trials
            .map(
              (t) =>
                '<div class="risk pair"><b>' +
                t.time +
                '</b><span>' +
                qty(t.placed) +
                ' placed</span></div>',
            )
            .join('') +
          (!locked && r.latest > r.initial
            ? button('delayStart', 'Try ' + time(r.latest) + ' departure', true)
            : '')
    } else {
      const max = r.closures[0]?.lost
      html +=
        '<h3>' +
        (max
          ? 'Confirm ' +
            r.closures
              .filter((c) => c.lost === max)
              .map((c) => name(c.id))
              .join(' or ') +
            ' first.'
          : 'No single closure reduces coverage.') +
        '</h3><p>Best coverage places ' +
        qty(r.comparison.optimal.placed) +
        '. Each test removes one recipient and replans.</p>' +
        r.closures
          .map(
            (c) =>
              '<div class="risk pair"><div><strong>' +
              name(c.id) +
              '</strong><div>' +
              c.alternative.placed +
              ' placed · ' +
              c.lost +
              ' lost</div></div>' +
              (!locked ? '<button class="action" data-close="' + c.id + '">Apply</button>' : '') +
              '</div>',
          )
          .join('')
    }
    $('#contents').innerHTML = html + log
    if ($('#delayStart'))
      $('#delayStart').onclick = () => attempt(() => store.replace({ ...d, delay: r.latest }))
    $$('[data-close]').forEach(
      (b) =>
        (b.onclick = () =>
          attempt(() => {
            const next = store.read()
            next.sites[Number(b.dataset.close) - 1].capacity = 0
            store.replace(next)
            window.scrollTo(0, 0)
          })),
    )
  } catch (error) {
    console.error(error)
    $('#contents').textContent = 'Local agents could not complete this check. Reload and try again.'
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
$('#local').onclick = $('#audit').onclick = () => check('closures')
$('#latest').onclick = () => check('delay')
$('#edit').onclick = () => (record.history.length ? adjust() : openEditor(modal, 'edit'))
$('#new').onclick = () => onboarding(modal)
$('#library').onclick = () => attempt(library)
$('#compare').onclick = compare
$('#sheet').onclick = driver
window.addEventListener('shiftchange', () => {
  mode = 'best'
  draw()
  panel.close()
})
draw()
{
  const { mountRelay } = await import('./relay.js')
  mountRelay(modal, panel)
}
try {
  await boot('#agent-app', {
    originUrl: new URL('./', import.meta.url).href,
    sandboxWorkerUrl: new URL('./runtime/sandbox-worker.js', import.meta.url).href,
  })
} catch (err) {
  console.error(err)
  $('#agent-app').textContent = 'Could not load agent chat. Reload to retry.'
}
