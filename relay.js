import { status, syncLive, recover } from './state.js'
import { asInput, safe, minutes, download } from './format.js'
import { total, solve, hhmm } from './solver.js'
import { map } from './geography.js'
import { icon } from './art.js'
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const embedded = !$('meta[name=coordination]')
const lan = $('meta[name=coordination]')?.content === 'lan'
const storage = 'cratewise.on-device.2'
let local
if (embedded) {
  const { createHub } = await import('./hub.js')
  const hub = createHub(new URL('./', import.meta.url).href.replace(/\/$/, ''))
  try {
    hub.resume(JSON.parse(sessionStorage.getItem(storage)))
  } catch {
    sessionStorage.removeItem(storage)
  }
  local = (body, dispatch) => {
    const result = hub.act(structuredClone(body), dispatch)
    if (body.op !== 'read' && body.op !== 'links') {
      const snapshot = hub.checkpoint()
      if (snapshot) sessionStorage.setItem(storage, JSON.stringify(snapshot))
      else sessionStorage.removeItem(storage)
    }
    return structuredClone(result)
  }
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.data?.type !== 'cratewise-role' || !e.ports[0]) return
    if (!['driver', 'pantry'].some((role) => $('#' + role + 'Preview').contentWindow === e.source))
      return
    const channel = e.ports[0]
    try {
      channel.postMessage({ data: local(e.data.request, false) })
    } catch (err) {
      channel.postMessage({ error: err.message })
    }
    channel.close()
  })
}

const slot = embedded ? 'cratewise.device.token' : 'cratewise.live.v2'
let token = sessionStorage.getItem(slot),
  snapshot,
  working = false,
  modal,
  panel,
  preview = '',
  started = false,
  disconnected = false
const fault = (message) => ($('#fault').textContent = message)
async function api(op, extra = {}) {
  if (embedded) return local({ op, token, version: snapshot?.version, ...extra }, true)
  const response = await fetch('./api/coordination', {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op, token, version: snapshot?.version, ...extra }),
    signal: AbortSignal.timeout(6500),
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error)
  return data
}
function tab(role) {
  $('#workshop').dataset.tab = role
  $$('[data-role]').forEach((b) => b.setAttribute('aria-pressed', String(role === b.dataset.role)))
}
async function frame(role, key = '') {
  const result = await api('links', { for: role, key })
  if (!token || (role === 'pantry' && key !== preview)) return
  // Only the hash travels to the frame. The phone QR can use a separate LAN origin.
  $('#' + role + 'Preview').src =
    './field.html?' +
    (embedded ? 'device=1&' : '') +
    'view=' +
    crypto.randomUUID() +
    new URL(result.url).hash
}
function present() {
  $('#relay').hidden = false
  $('#dispatch').hidden = true
  $('.bar').hidden = true
  window.scrollTo(0, 0)
}
function leave() {
  token = null
  snapshot = null
  preview = ''
  started = false
  disconnected = false
  sessionStorage.removeItem(slot)
  $$('iframe')
    .filter((f) => f.closest('#relay'))
    .forEach((f) => (f.src = 'about:blank'))
  $('#relay').hidden = true
  $('#dispatch').hidden = false
  $('.bar').hidden = false
  panel.close()
  window.scrollTo(0, 0)
}
async function start(practice) {
  if (working) return
  working = true
  try {
    const d = status()
    if (!practice && (d.closed || d.issued || d.live || d.history.length))
      throw Error('Choose an unissued run to start pairing.')
    const r = await api(
      'create',
      practice ? { practice: true } : { spec: asInput(d.shift), practice: false },
    )
    token = r.token
    sessionStorage.setItem(slot, token)
    snapshot = null
    preview = ''
    started = false
    disconnected = false
    panel.close()
    present()
  } catch (e) {
    modal('Could not start', '<p>' + safe(e.message) + '</p>')
  } finally {
    working = false
  }
  await poll()
}
async function poll() {
  if (working || !token) return
  working = true
  try {
    const data = await api('read')
    if (!started) {
      started = true
      present()
      tab(data.demo ? 'pantry' : 'dispatch')
      await frame('driver')
    }
    if (snapshot?.version !== data.version || disconnected) {
      disconnected = false
      fault('')
      syncLive(data)
      snapshot = data
      draw()
    }
  } catch (e) {
    disconnected = true
    present()
    fault('Connection unavailable. Verify the driver’s status separately. ' + e.message)
    if ($('#approve')) $('#approve').disabled = true
  } finally {
    working = false
  }
}
function instruction(s) {
  const a = s.approved
  if (s.closed)
    return [
      'Every crate has a home.',
      'The volunteer confirmed the last drop. Review the receipt below and close the session.',
    ]
  if (s.departed && a && a.capacity === 0)
    return ['The van needs a new stop.', 'Wait for the volunteer to confirm the refusal while parked.']
  if (s.departed && a) {
    const remaining = s.shift.sites[a.id - 1].capacity
    if (remaining < total(a.load))
      return [
        remaining ? 'The pantry has less room.' : 'The pantry just closed.',
        'Volunteer · Once parked at ' +
          safe(a.place.name) +
          ', record how many crates were accepted. Unaccepted crates stay on the van.',
      ]
    if (s.demo && !s.history.length)
      return [
        'Eight crates are on the way.',
        'Pantry · Imagine the cooler has failed. Choose “We’re closed” or lower the capacity to see who else can take the berries.',
      ]
    return [
      'The van is heading to ' + safe(a.place.name) + '.',
      'Volunteer · Once parked there, confirm what the recipient accepted and the actual time.',
    ]
  }
  if (a)
    return [
      safe(a.place.name) + ' is next.',
      'Volunteer · Check the location and load, then confirm departure.',
    ]
  if (s.proposed)
    return [
      s.history.length ? 'Where can the remaining crates go?' : 'Choose the first drop.',
      'Dispatch · Check the proposed stop and the time left. Send the assignment to the volunteer when ready.',
    ]
  return [
    'No receiving site fits.',
    'Check capacity and hours with the pantries. Confirm the disposition of remaining food separately.',
  ]
}
function draw() {
  const s = snapshot,
    d = s.shift
  $('#mode').textContent =
    (embedded ? 'On-device' : s.demo ? 'Practice' : 'Live') +
    ' · ' +
    (embedded ? 'One browser tab' : lan ? 'Private network' : 'This device')
  const [heading, detail] = instruction(s)
  const delivered = total(s.initial.supply) - total(d.supply)
  $('#relayTitle').innerHTML =
    '<div><div class="kicker">' +
    safe(d.title) +
    ' · ' +
    d.date +
    '</div><h1>' +
    heading +
    '</h1><p>' +
    detail +
    '</p></div><div class="tally"><strong>' +
    delivered +
    ' / ' +
    total(s.initial.supply) +
    '</strong>crates delivered</div>'
  const selected = $('#pantrySelect')
  selected.innerHTML = s.keys
    .map((key, i) => '<option value="' + key + '">' + safe(d.locations[i + 1].name) + '</option>')
    .join('')
  if (!s.keys.includes(preview)) {
    preview = s.keys[0] || ''
    if (preview) frame('pantry', preview).catch((e) => fault(e.message))
  }
  if (preview) selected.value = preview
  else selected.innerHTML = '<option>All stops recorded</option>'
  selected.onchange = () => {
    preview = selected.value
    frame('pantry', preview).catch((e) => fault(e.message))
  }
  $('#events').innerHTML =
    '<div><h2>Delivery log</h2><p>' +
    (embedded ? 'On-device exercise' : 'Updates from the paired devices') +
    ' · expires ' +
    new Date(s.expires).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
    '</p><button id="archiveLive" class="bare">Export record</button></div><ol>' +
    s.events
      .map((e) => '<li>' + safe(e) + '</li>')
      .reverse()
      .join('') +
    '</ol>'
  $('#archiveLive').onclick = () => download('cratewise-live-record.json', { ...status(), live: false })
  $('#decision').innerHTML =
    '<div class="framehead">Dispatch · ' +
    total(d.supply) +
    ' aboard</div><div id="liveMap"></div><div class="decisionbody"><div id="suggestion"></div><div id="departure"></div><div id="approval"></div></div>'
  if (!s.departed && !s.closed) {
    $('#departure').innerHTML =
      '<label>Departure from ' +
      safe(d.locations[0].name) +
      '<input type="time" id="leaveAt" required min="' +
      hhmm(d.start + d.delay) +
      '" value="' +
      hhmm(d.start + d.delay) +
      '"></label>'
    $('#leaveAt').onchange = propose
  }
  propose()
}
function propose() {
  const s = snapshot,
    d = structuredClone(s.shift)
  const when = $('#leaveAt')?.value || hhmm(d.start + d.delay)
  const delay = minutes(when) - d.start
  if (delay < d.delay) {
    $('#approval').textContent = 'Choose a later departure.'
    return
  }
  d.delay = delay
  const { best, nearest } = solve(d)
  const a = s.departed ? s.approved : null
  const drop = a ?? best.drops[0]
  const html = $('#suggestion')
  $('#liveMap').innerHTML = map(d, a ? { drops: [a] } : best)
  $$('#liveMap [data-site]').forEach((e) => {
    e.removeAttribute('role')
    e.removeAttribute('tabindex')
  })
  if (!drop) {
    html.innerHTML = s.closed
      ? '<h2>All ' +
        total(s.initial.supply) +
        ' received</h2><p>Final drop · ' +
        safe(d.locations[0].name) +
        '</p>'
      : '<h2>No eligible drop</h2><p>Ask the pantry to update capacity or adjust the time.</p>'
    $('#approval').innerHTML = ''
    return
  }
  const i = drop.id,
    p = d.locations[i],
    site = d.sites[i - 1],
    key = s.keys[i - 1]
  const load = drop.load
    .map((n, k) => (n ? n + ' ' + safe(d.names[k]) : ''))
    .filter(Boolean)
    .join(' · ')
  const arrival = a ? a.arrival : hhmm(d.start + drop.arrive)
  const assigned = s.approved?.key === key && delay === s.shift.delay
  html.innerHTML =
    '<div class="kicker">' +
    (a ? 'En route' : assigned ? 'Approved' : 'Suggested next stop') +
    '</div><h2>' +
    safe(p.name) +
    '</h2><p><b>' +
    load +
    '</b> · Arrive ' +
    arrival +
    ' · Closes ' +
    hhmm(d.start + site.close) +
    '</p>' +
    (a
      ? '<p class="alert">' +
        (site.capacity < total(a.load)
          ? 'Capacity changed. Wait for the actual quantity at this stop before reassigning.'
          : 'The volunteer will report acceptance here. No GPS tracking.') +
        '</p>'
      : '<p class="hint">This plan places ' +
        best.placed +
        ' of ' +
        total(d.supply) +
        ' crates, with ' +
        best.drive +
        ' min driving. Nearest first places ' +
        nearest.placed +
        ' in ' +
        nearest.drive +
        ' min.</p>')
  $('#approval').innerHTML =
    a || assigned
      ? ''
      : '<button class="action primary" id="approve">Send ' +
        total(drop.load) +
        ' to ' +
        safe(p.name) +
        ' ' +
        icon('arrow') +
        '</button>'
  if ($('#approve'))
    $('#approve').onclick = async () => {
      if (working || disconnected) return
      working = true
      try {
        const result = await api('approve', { time: when, key, load: drop.load })
        syncLive(result)
        snapshot = result
        draw()
        tab('driver')
      } catch (e) {
        fault(e.message)
      } finally {
        working = false
      }
    }
}
async function pairing() {
  const s = snapshot
  if (!s) return
  const choices =
    '<option value="">Volunteer · current assignment</option>' +
    s.keys
      .map(
        (k, i) =>
          '<option value="' + k + '">Pantry · ' + safe(s.shift.locations[i + 1].name) + '</option>',
      )
      .join('')
  modal(
    'Pair a device',
    '<p>' +
      (lan
        ? 'Use trusted private Wi-Fi only. This connection is unencrypted. Anyone holding a link can act in that role.'
        : 'This session is limited to this computer. Use the interactive previews or open a link in a new tab. For phones on trusted Wi-Fi, first end the session and restart with <code>node server.js --lan</code>.') +
      '</p><label>Access for<select id="targetRole">' +
      choices +
      '</select></label><div id="code"></div>',
  )
  async function refresh(rotate = false) {
    const key = $('#targetRole').value
    const role = key ? 'pantry' : 'driver'
    try {
      const data = await api('links', { for: role, key, rotate, qr: true })
      if (!$('#code') || $('#targetRole').value !== key) return
      $('#code').innerHTML =
        (data.qr && lan
          ? '<img alt="Private phone pairing code" width="245" src="' + data.qr + '">'
          : '') +
        '<p>Expires ' +
        new Date(data.expires).toLocaleTimeString() +
        '. Rotating immediately invalidates the previous link.</p><div class="buttons"><a class="action" id="fieldLink" href="' +
        safe(data.url) +
        '" target="_blank" rel="noopener noreferrer">Open role</a><button class="action" id="copyLink">Copy link</button><button class="bare" id="rotate">Rotate link</button></div>'
      $('#copyLink').onclick = async () => {
        try {
          await navigator.clipboard.writeText(data.url)
          $('#copyLink').textContent = 'Copied'
        } catch {
          $('#copyLink').textContent = 'Copy the Open role link'
        }
      }
      $('#rotate').onclick = () => refresh(true)
      if (rotate && (role === 'driver' || preview === key)) await frame(role, key)
    } catch (e) {
      if ($('#code')) $('#code').textContent = e.message
    }
  }
  $('#targetRole').onchange = () => refresh()
  await refresh()
}
export function mountRelay(open, dialog) {
  modal = open
  panel = dialog
  if (embedded) {
    $('#links').hidden = true
    $('#pair').textContent = 'Try all roles'
    $('#scenario .kicker').textContent = 'Volunteer dispatch · On-device exercise'
    $('#scenario p').textContent =
      'Play all three roles in this tab. Report a closure, reroute the van and record who received the blueberries. No devices are paired.'
    $('#pair').onclick = () => start(false)
  }
  $('#practice').onclick = () => start(true)
  if (!embedded)
    $('#pair').onclick = () => {
      modal(
        'Start a paired run?',
        '<p>This starts a separate run on this computer. Your current load, recipients and coordinates go to its local server for 90 minutes. The browser saves delivery records. The volunteer sees the current stop. Each pantry sees only its own receiving information.</p><p>' +
          (lan
            ? 'Phone links work over unencrypted local Wi-Fi. Share only on a trusted private network.'
            : 'Access is limited to this computer. The previews are working role clients.') +
          '</p><button class="action primary" id="startPair">Start paired run</button>',
      )
      $('#startPair').onclick = () => start(false)
    }
  $('#links').onclick = pairing
  $('#leave').onclick = () => {
    modal(
      'End live session?',
      '<p>' +
        (embedded
          ? 'This ends all three roles in this tab. The latest delivery record stays in this browser.'
          : disconnected
            ? 'The server is unreachable. Recovering a local snapshot cannot revoke active links. Stop the server and confirm the last report first.'
            : 'All phone links will stop working. This browser retains the latest recorded quantities. Confirm the van has stopped using the live instructions.') +
        '</p><button class="action primary" id="endLive">' +
        (disconnected ? 'Recover saved snapshot' : 'End and review run') +
        '</button>',
    )
    $('#endLive').onclick = async () => {
      try {
        if (disconnected) {
          if (status().live) recover()
        } else {
          const data = await api('end')
          syncLive(data, false)
        }
        leave()
      } catch (e) {
        panel.close()
        fault(e.message)
      }
    }
  }
  $$('[data-role]').forEach((b) => (b.onclick = () => tab(b.dataset.role)))
  if (token) poll()
  setInterval(poll, embedded ? 350 : 1150)
}
