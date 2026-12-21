// Stringify this self-contained app into a portable HTML file. No network,
// external styles, origin dependencies or parent-window calls are allowed.
function mobile(ticket) {
  const $ = (selector) => document.querySelector(selector)
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
  const sum = (a) => a.reduce((n, v) => n + v, 0)
  const fmt = (n) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
  let spanish = false
  const t = (en, es) => (spanish ? es : en)
  const labels = {
    '#demo': ['Practice run · Do not make deliveries', 'Simulacro · No hacer entregas'],
    '#speak': ['Read this stop aloud', 'Leer esta parada en voz alta'],
    '#save': ['Save report for dispatch', 'Guardar informe para coordinación'],
    '#undo': ['Undo last entry', 'Deshacer el último registro'],
    '#clear': ['Clear progress', 'Borrar progreso'],
    '#return p': [
      'For a route change, stop here and wait for a new file. Your original file is retired once dispatch accepts this report.',
      'Para cambiar la ruta, detente aquí y espera otro archivo. El anterior caduca cuando coordinación acepta el informe.',
    ],
    footer: [
      'All times are local. Check actual times before recording. This offline file cannot receive changes. Confirm routing and site readiness separately. Keep it private.',
      'Las horas son locales. Comprueba la hora real antes de guardar. Este archivo sin conexión no puede recibir cambios. Confirma la ruta y la disponibilidad por separado. Mantén el archivo privado.',
    ],
  }
  $('#language').onclick = () => {
    const values = Array.from(document.querySelectorAll('#form input,#form select'), (el) => el.value)
    spanish = !spanish
    document.documentElement.lang = spanish ? 'es' : 'en'
    $('#language').textContent = t('Español', 'English')
    $('#status').textContent = ''
    paint()
    document.querySelectorAll('#form input,#form select').forEach((el, i) => (el.value = values[i]))
    voices()
  }
  const key = 'cratewise.driver.' + ticket.id
  const blank = {
    schema: 'cratewise-return/2',
    ticket: ticket.id,
    run: ticket.run,
    revision: ticket.revision,
    pickup: null,
    visits: [],
  }
  let r = blank
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (saved?.ticket === ticket.id) r = saved
  } catch {}
  function write() {
    try {
      localStorage.setItem(key, JSON.stringify(r))
      $('#status').textContent = t('Saved on this device', 'Guardado en el dispositivo')
    } catch {
      $('#status').textContent = t(
        'Keep this file open. Save a report before leaving.',
        'No cierres este archivo sin guardar el informe.',
      )
    }
  }
  function load(a) {
    return a
      .map((n, i) =>
        n ? '<div class="row">' + esc(ticket.products[i]) + '<strong>' + n + '</strong></div>' : '',
      )
      .join('')
  }
  function locate(p) {
    return '<h1>' + esc(p.name) + '</h1><p>' + esc(p.address) + '<br>' + p.lat + ', ' + p.lon + '</p>'
  }
  function paint() {
    if ('speechSynthesis' in window) speechSynthesis.cancel()
    Object.entries(labels).forEach(([selector, words]) => ($(selector).textContent = t(...words)))
    const current = ticket.stops[r.visits.length]
    const remaining = ticket.load.map((n, k) => n - r.visits.reduce((s, v) => s + v.accepted[k], 0))
    $('#progress').value = r.visits.length + (r.pickup ? 1 : 0)
    $('#context').textContent = ticket.date + ' · ' + ticket.title + ' · ' + ticket.id.slice(0, 8)
    $('#demo').hidden = !ticket.demo
    $('#notice').textContent = ''
    const last = r.visits.at(-1)?.time ?? r.pickup
    let html = ''
    if (!r.pickup) {
      html =
        '<small>' +
        t('Pickup · ', 'Recogida · ') +
        '' +
        ticket.depart +
        '</small>' +
        locate(ticket.pickup) +
        '<h2>' +
        t('Verify ', 'Verificar ') +
        '' +
        sum(remaining) +
        '' +
        t(' crates</h2>', ' cajas</h2>') +
        '' +
        load(remaining) +
        '<label>' +
        t('Actual departure', 'Salida real') +
        '<input type="time" required id="when" min="' +
        fmt(ticket.start) +
        '" value="' +
        ticket.depart +
        '"></label><button id="pick">' +
        t('Confirm pickup', 'Confirmar recogida') +
        '</button>'
    } else if (current) {
      const planned = fmt(ticket.start + current.finish)
      const time = planned > last ? planned : ''
      html =
        '<small>' +
        t('Drop ', 'Parada ') +
        '' +
        (r.visits.length + 1) +
        '' +
        t(' of ', ' de ') +
        '' +
        ticket.stops.length +
        ' · ' +
        current.opens +
        ' – ' +
        current.closes +
        '</small>' +
        locate(current.place) +
        '<p>' +
        t('Planned arrival ', 'Llegada prevista ') +
        '' +
        fmt(ticket.start + current.arrive) +
        '' +
        t(' · Finish ', ' · Fin ') +
        '' +
        planned +
        '</p><h2>' +
        t('Crates accepted', 'Cajas aceptadas') +
        '</h2>' +
        current.load
          .map((n, k) =>
            n
              ? '<label class="row">' +
                esc(ticket.products[k]) +
                ' · ' +
                n +
                '' +
                t(' offered', ' ofrecidas') +
                '<input type="number" min="0" max="' +
                n +
                '" value="' +
                n +
                '" required data-index="' +
                k +
                '"></label>'
              : '',
          )
          .join('') +
        '<button type="button" id="refuse" class="light">' +
        t('Mark all refused', 'Marcar todo rechazado') +
        '</button><label>' +
        t('If short, choose a reason', 'Si faltan cajas, indica el motivo') +
        '<select id="reason"><option value="">' +
        t('All accepted', 'Todo aceptado') +
        '</option><option value="Closed">' +
        t('Closed', 'Cerrado') +
        '</option><option value="No room">' +
        t('No room', 'Sin espacio') +
        '</option><option value="Product declined">' +
        t('Product declined', 'Producto rechazado') +
        '</option><option value="Other">' +
        t('Other', 'Otro') +
        '</option></select></label><label>' +
        t('Actual completion', 'Hora real de fin') +
        '<input type="time" required id="when" value="' +
        time +
        '"></label><button id="record">' +
        t('Record stop', 'Guardar parada') +
        '</button>'
    } else {
      html =
        '<small>' +
        t('Route finished', 'Ruta terminada') +
        '</small><h1>' +
        sum(ticket.load.map((n, k) => n - remaining[k])) +
        '' +
        t(' crates delivered', ' cajas entregadas') +
        '</h1><p>' +
        t(
          'Send your report to dispatch privately to reconcile this run.',
          'Envía el informe por un medio privado a coordinación.',
        ) +
        '</p>'
    }
    $('#form').innerHTML = html
    $('#return').hidden = !r.visits.length
    $('#undo').hidden = !r.pickup
    $('#review').innerHTML =
      '<h2>' +
      t('Still aboard · ', 'A bordo · ') +
      '' +
      sum(remaining) +
      '</h2>' +
      load(remaining) +
      r.visits
        .map(
          (v, i) =>
            '<p>' +
            v.time +
            ' · ' +
            esc(ticket.stops[i].place.name) +
            '<br><b>' +
            sum(v.accepted) +
            t(' accepted', ' aceptadas') +
            '</b> ' +
            esc(v.reason) +
            '</p>',
        )
        .join('')
    $('#form').oninput = () => ($('#notice').textContent = '')
    $('#form').onsubmit = (e) => {
      e.preventDefault()
      const time = $('#when').value
      if (!r.pickup) {
        r.pickup = time
      } else {
        if (time <= last) {
          $('#notice').textContent =
            t('Enter a completion time later than ', 'Ingresa una hora posterior a ') + last
          return
        }
        const accepted = current.load.map((n, k) =>
          n ? Number($('[data-index="' + k + '"]').value) : 0,
        )
        const reason = $('#reason').value
        if (sum(accepted) < sum(current.load) && !reason) {
          $('#notice').textContent = t('Select a reason for the short drop.', 'Selecciona el motivo.')
          return
        }
        if (sum(accepted) === sum(current.load) && reason) {
          $('#notice').textContent = t(
            'Adjust quantities or select All accepted.',
            'Ajusta las cantidades o selecciona Todo aceptado.',
          )
          return
        }
        r.visits.push({ id: current.id, accepted, reason, time })
      }
      write()
      paint()
      scrollTo(0, 0)
    }
    if ($('#refuse'))
      $('#refuse').onclick = () => {
        document.querySelectorAll('[data-index]').forEach((n) => (n.value = 0))
        $('#reason').focus()
      }
  }
  const speech = window.speechSynthesis
  const available = () =>
    speech?.getVoices().filter((v) => v.localService && v.lang.startsWith(t('en', 'es'))) ?? []
  function voices() {
    $('#speak').hidden = !available().length
  }
  voices()
  if (speech) speech.onvoiceschanged = voices
  $('#speak').onclick = () => {
    const voice = available()[0]
    if (!voice) return
    speech.cancel()
    const stop = ticket.stops[r.visits.length]
    const location = r.pickup ? stop?.place : ticket.pickup
    const amounts = r.pickup ? stop?.load : ticket.load
    const words = location
      ? [
          r.pickup ? t('Next stop', 'Siguiente parada') : t('Pickup', 'Recogida'),
          location.name,
          r.pickup
            ? t('Closes ', 'Cierra a las ') + stop.closes
            : t('Depart ', 'Salida ') + ticket.depart,
          ...amounts.map((n, i) => (n ? n + t(' crates of ', ' cajas de ') + ticket.products[i] : '')),
        ]
          .filter(Boolean)
          .join('. ')
      : t(
          'Route complete. Return your report to dispatch.',
          'Ruta terminada. Devuelve el informe a coordinación.',
        )
    const line = new SpeechSynthesisUtterance(words)
    line.voice = voice
    line.lang = voice.lang
    speech.speak(line)
  }
  $('#undo').onclick = () => {
    if (r.visits.length) r.visits.pop()
    else r.pickup = null
    write()
    paint()
  }
  $('#save').onclick = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }))
    a.download = 'return-' + ticket.id.slice(0, 8) + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    $('#status').textContent = t(
      'Report prepared. Return it privately to dispatch.',
      'Informe listo. Envíalo por un medio privado.',
    )
  }
  $('#clear').onclick = () => {
    if (
      confirm(
        t(
          'Clear recorded progress from this device? Save the report first.',
          '¿Borrar el progreso? Guarda antes el informe.',
        ),
      )
    ) {
      try {
        localStorage.removeItem(key)
      } catch {}
      location.reload()
    }
  }
  paint()
}
export function driverFile(ticket) {
  const data = JSON.stringify(ticket).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e')
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><title>Cratewise • Driver</title>' +
    '<style>*{box-sizing:border-box}body{font:16px/1.45 system-ui;margin:auto;padding:20px 18px 50px;max-width:540px;color:#153e34;background:#f7f8f1;overflow-wrap:anywhere}header{font-weight:850;font-size:23px;letter-spacing:-1px}small{font-size:14px;font-weight:700;color:#23704d}form,#review{padding:22px;border:1px solid #ceddd2;background:white;border-radius:22px;margin:14px 0}h1{font-size:31px;line-height:1.12;margin:12px 0;letter-spacing:-1px}h2{font-size:19px;letter-spacing:-.4px}p{color:#4e665c;margin:10px 0}progress{width:100%;height:10px;accent-color:#226448}label{display:block;margin-top:16px;font-weight:650}input,select,button{font:inherit;padding:12px;min-width:0;width:100%;border-radius:10px;border:1px solid #bdcec4;background:white;color:inherit;margin-top:6px}button{font-weight:bold;background:#206548;color:white;margin-top:14px;cursor:pointer}.light{background:#ebf3e9;color:#20593e}.row{display:flex;align-items:center;justify-content:space-between;border-top:1px solid #d4e6d6;padding:9px 0;gap:8px;margin-top:0}input[type=number]{width:75px;text-align:center;font-weight:bold;margin:0}#notice{color:#ac4313;font-weight:700}#demo{padding:7px 12px;border-radius:8px;background:#ffedb8;font-size:14px}#return{padding:12px 0}#context,#status,footer{font-size:14px}</style>' +
    '<header>Cratewise<button id="language" class="light" style="float:right;width:auto;margin:0;padding:6px 13px;font-size:15px">Español</button></header><p id="context"></p><p id="demo">Practice run · Do not make deliveries</p><progress id="progress" max="' +
    (ticket.stops.length + 1) +
    '"></progress><button id="speak" class="light" hidden>Read this stop aloud</button><form id="form"></form><p role="alert" id="notice"></p><section id="return"><button id="save">Save report for dispatch</button><p>For a route change, stop here and wait for a new file. Your original file is retired once dispatch accepts this report.</p></section><p role="status" id="status"></p><button class="light" id="undo">Undo last entry</button><section id="review"></section><footer>All times are local. Check actual times before recording. This offline file cannot receive changes. Confirm routing and site readiness separately. Keep it private.</footer><button class="light" id="clear">Clear progress</button><script>(' +
    mobile.toString() +
    ')(' +
    data +
    ')</script></html>'
  )
}
