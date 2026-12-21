const $ = (s) => document.querySelector(s)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const embedded = new URL(location.href).searchParams.has('device')
const token = location.hash.slice(1) || history.state?.roleKey
history.replaceState({ roleKey: token }, '', location.pathname + location.search)
let current = null,
  spanish = false,
  busy = false,
  connected = false,
  loading = false,
  expired = false
const t = (en, es) => (spanish ? es : en)
const sum = (a) => a.reduce((s, n) => s + n, 0)
const speak = window.speechSynthesis
const voice = () => speak?.getVoices().find((v) => v.localService && v.lang.startsWith(t('en', 'es')))
const btn = (id, txt, cls = 'primary') =>
  '<button type="button" class="' + cls + '" id="' + id + '">' + txt + '</button>'
const inputTime = (label, value) =>
  '<label>' + label + '<input type="time" id="when" required value="' + value + '"></label>'
const showError = (msg) => ($('#notice').textContent = msg)
function signal(ok) {
  connected = ok
  $('#signal').textContent = ok
    ? embedded
      ? t('On device', 'En este dispositivo')
      : t('Connected', 'En línea')
    : t('Disconnected', 'Sin conexión')
  $('#signal').className = ok ? '' : 'failed'
  document.querySelectorAll('#state button:not(#speak)').forEach((b) => (b.disabled = busy || !ok))
}
async function request(op, params = {}) {
  if (embedded)
    return new Promise((resolve, reject) => {
      const { port1, port2 } = new MessageChannel()
      const timer = setTimeout(() => {
        port1.close()
        reject(Error('Open this role in the original run.'))
      }, 4000)
      port1.onmessage = (e) => {
        clearTimeout(timer)
        port1.close()
        if (e.data.error) reject(Error(e.data.error))
        else resolve(e.data.data)
      }
      window.parent.postMessage(
        { type: 'cratewise-role', request: { token, op, version: current?.version, ...params } },
        location.origin,
        [port2],
      )
    })
  const response = await fetch('./api/coordination', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, op, version: current?.version, ...params }),
    credentials: 'omit',
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  })
  if (response.status === 401 || response.status === 404) {
    expired = true
    $('#state').innerHTML =
      '<h1>' +
      t('Link inactive', 'Enlace inactivo') +
      '</h1><p>' +
      t('Ask dispatch for a new private link.', 'Pide otro enlace a coordinación.') +
      '</p>'
    throw Error(t('This link is no longer active.', 'Este enlace ya no está activo.'))
  }
  const data = await response.json()
  if (!response.ok) throw Error(data.error)
  return data
}
async function poll() {
  if (busy || loading || expired) return
  loading = true
  try {
    const data = await request('read')
    if (busy || (current && data.version < current.version)) return
    if (!current || data.version !== current.version) {
      const old = current
      current = data
      draw()
      if (old)
        showError(
          t('New information. Review before confirming.', 'Hay cambios. Revisa antes de confirmar.'),
        )
    } else if (!connected) showError('')
    signal(true)
  } catch (e) {
    if (!expired)
      showError(
        t(
          'Connection lost. Check with dispatch before continuing.',
          'Sin conexión. Consulta con coordinación antes de continuar.',
        ),
      )
    signal(false)
  } finally {
    loading = false
  }
}
async function post(op, params) {
  if (!connected || busy) return
  busy = true
  signal(true)
  try {
    current = await request(op, params)
    draw()
    showError('')
  } catch (e) {
    showError(
      e.name === 'TimeoutError' || e.name === 'TypeError'
        ? t(
            'Outcome unknown. Verify the latest state before trying again.',
            'Resultado desconocido. Comprueba el estado.',
          )
        : e.message,
    )
  } finally {
    busy = false
    signal(!expired)
    poll()
  }
}
function pantry(c) {
  if (c.done)
    return (
      '<h1>' +
      t('Stop recorded', 'Parada registrada') +
      '</h1><p>' +
      t('Dispatch has the final report.', 'Coordinación tiene el informe.') +
      '</p>'
    )
  const load = c.incoming
  return (
    '<small>' +
    t('Receiving window', 'Horario') +
    ' · ' +
    c.opens +
    ' – ' +
    c.closes +
    '</small><h1>' +
    esc(c.site) +
    '</h1>' +
    '<p class="hint">' +
    c.crops.map(esc).join(' · ') +
    '</p>' +
    (load
      ? '<div class="offer"><strong>' +
        load.count +
        t(' on the way', ' en camino') +
        '</strong><span>' +
        t('Expected arrival', 'Llegada prevista') +
        ' · ' +
        load.arrival +
        '</span></div>'
      : '') +
    (c.capacity === 0
      ? '<p class="flag">' +
        t('Closed. Dispatch has been notified.', 'Cerrado. Coordinación recibió el aviso.') +
        '</p>'
      : '<p>' +
        t('You can accept ', 'Puedes recibir ') +
        '<b>' +
        c.capacity +
        '</b>' +
        t(' crates. Has that changed?', ' cajas. ¿Cambió tu capacidad?') +
        '</p>' +
        btn('closed', t('We’re closed', 'Estamos cerrados'), 'danger')) +
    '<form id="capacityForm"><label>' +
    t('Crates you can take now', 'Cajas que puedes recibir ahora') +
    '<input id="capacity" type="number" min="0" max="500" step="1" required value="' +
    c.capacity +
    '"></label><button class="primary">' +
    t('Update capacity', 'Actualizar capacidad') +
    '</button></form>'
  )
}
function driver(c) {
  const a = c.assignment
  const onboard = c.remaining
    .map((n, i) => (n ? n + ' ' + esc(c.products[i]) : ''))
    .filter(Boolean)
    .join(' · ')
  if (!a)
    return (
      '<small>' +
      t('Parked at ', 'En ') +
      esc(c.origin.name) +
      '</small><h1>' +
      t('Wait for dispatch', 'Espera instrucciones') +
      '</h1><div class="offer"><strong>' +
      sum(c.remaining) +
      t(' on board', ' a bordo') +
      '</strong><span>' +
      onboard +
      '</span></div><p>' +
      t(
        'Your next stop will appear here after approval.',
        'La siguiente parada aparecerá al ser aprobada.',
      ) +
      '</p>'
    )
  let body =
    '<small>' +
    t('Next stop', 'Próxima parada') +
    ' · ' +
    a.opens +
    ' – ' +
    a.closes +
    '</small><h1>' +
    esc(a.name) +
    '</h1><p class="hint">' +
    esc(a.address) +
    '<br>' +
    a.lat +
    ', ' +
    a.lon +
    '</p>'
  if (a.capacity < sum(a.load))
    body +=
      '<p class="flag">' +
      (a.capacity
        ? t('Capacity changed to ', 'Capacidad actual ') + a.capacity + '.'
        : t('Pantry closed.', 'El local cerró.')) +
      ' ' +
      t(
        'When parked at this stop, confirm what they took.',
        'Cuando estés estacionado allí, confirma cuánto recibieron.',
      ) +
      '</p>'
  body +=
    '<div class="offer"><strong>' +
    sum(a.load) +
    t(' to unload', ' para entregar') +
    '</strong><span>' +
    a.load
      .map((n, i) => (n ? n + ' ' + esc(c.products[i]) : ''))
      .filter(Boolean)
      .join(' · ') +
    '</span></div>' +
    btn('speak', t('Read stop aloud', 'Leer parada en voz alta'), '')
  if (!c.departed)
    return (
      body +
      '<p class="hint">' +
      t('From ', 'Desde ') +
      esc(c.origin.name) +
      ' · ' +
      onboard +
      '</p><form id="departForm">' +
      inputTime(t('Actual departure', 'Salida real'), c.depart) +
      '<button class="primary">' +
      t('Confirm load & leave', 'Confirmar carga y salir') +
      '</button></form>'
    )
  return (
    body +
    '<form id="deliveryForm">' +
    a.load
      .map((n, i) =>
        n
          ? '<label class="line">' +
            esc(c.products[i]) +
            t(' accepted', ' aceptadas') +
            '<input type="number" min="0" max="' +
            n +
            '" required data-crop="' +
            i +
            '" value="' +
            Math.min(a.capacity, n) +
            '"></label>'
          : '',
      )
      .join('') +
    btn('none', t('None accepted', 'No recibieron nada'), 'danger') +
    '<label>' +
    t('Reason if short', 'Motivo si faltan') +
    '<select id="reason"><option value="">' +
    t('All accepted', 'Todo aceptado') +
    '</option><option value="Closed" ' +
    (!a.capacity ? 'selected' : '') +
    '>' +
    t('Closed', 'Cerrado') +
    '</option><option value="No room">' +
    t('No room', 'Sin espacio') +
    '</option><option value="Product declined">' +
    t('Product declined', 'Producto rechazado') +
    '</option><option value="Other">' +
    t('Other', 'Otro') +
    '</option></select></label>' +
    inputTime(t('Completed at', 'Hora de entrega'), a.finish) +
    '<button class="primary" id="report">' +
    t('Report from this stop', 'Registrar esta parada') +
    '</button></form>'
  )
}
function draw() {
  const c = current
  if (!c || expired) return
  speak?.cancel()
  $('#role').textContent = c.role === 'pantry' ? t('Pantry', 'Despensa') : t('Volunteer', 'Voluntario')
  $('#date').textContent = c.demo ? t('Practice only', 'Simulacro') : c.date
  $('#language').textContent = t('Español', 'English')
  $('#privacy').textContent =
    t(
      'Only use while parked. Keep your link private. Expires ',
      'Usar solo al estacionar. Enlace privado. Caduca ',
    ) + new Date(c.expires).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  $('#state').innerHTML = c.closed
    ? '<h1>' +
      t('Run complete', 'Ruta completada') +
      '</h1><p>' +
      t('All crates received. Thank you.', 'Recibimos todas las cajas. Gracias.') +
      '</p>'
    : c.role === 'pantry'
      ? pantry(c)
      : driver(c)
  if ($('#closed')) $('#closed').onclick = () => post('capacity', { capacity: 0 })
  if ($('#capacityForm'))
    $('#capacityForm').onsubmit = (e) => {
      e.preventDefault()
      post('capacity', { capacity: +$('#capacity').value })
    }
  if ($('#departForm'))
    $('#departForm').onsubmit = (e) => {
      e.preventDefault()
      post('depart', { time: $('#when').value })
    }
  if ($('#none'))
    $('#none').onclick = () => {
      document.querySelectorAll('[data-crop]').forEach((i) => (i.value = 0))
      $('#reason').focus()
    }
  if ($('#deliveryForm'))
    $('#deliveryForm').onsubmit = (e) => {
      e.preventDefault()
      const accepted = c.assignment.load.map((n, i) =>
        n ? +document.querySelector('[data-crop="' + i + '"]').value : 0,
      )
      const reason = $('#reason').value
      if (sum(accepted) < sum(c.assignment.load) !== !!reason)
        return showError(t('Check the quantities and reason.', 'Revisa cantidades y motivo.'))
      post('deliver', { time: $('#when').value, accepted, reason })
    }
  if ($('#speak')) {
    $('#speak').hidden = !voice()
    $('#speak').onclick = () => {
      const v = voice()
      if (!v) return
      const a = c.assignment
      const phrase = [
        a.name,
        t('Closes ', 'Cierra ') + a.closes,
        ...a.load.map((n, i) => (n ? n + t(' crates of ', ' cajas de ') + c.products[i] : '')),
      ].join('. ')
      const u = new SpeechSynthesisUtterance(phrase)
      u.voice = v
      u.lang = v.lang
      speak.cancel()
      speak.speak(u)
    }
  }
  signal(true)
}
if (speak)
  speak.onvoiceschanged = () => {
    if ($('#speak')) $('#speak').hidden = !voice()
  }
$('#language').onclick = () => {
  if (expired || busy) return
  const entries = [...document.querySelectorAll('input,select')].map((i) => i.value)
  spanish = !spanish
  document.documentElement.lang = spanish ? 'es' : 'en'
  draw()
  document.querySelectorAll('input,select').forEach((el, i) => (el.value = entries[i]))
  showError('')
}
poll()
setInterval(poll, embedded ? 350 : 1300)
