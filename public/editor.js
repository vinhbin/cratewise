import {
  sample,
  asInput,
  asCSV,
  parseRun,
  importInput,
  download,
  safe,
  today,
  estimate,
} from './format.js'
import { start, replace, status } from './state.js'
const $ = (s) => document.querySelector(s)
const field = (label, id, value, type = 'text', options = '') =>
  '<label>' +
  label +
  '<input name="' +
  id +
  '" type="' +
  type +
  '" value="' +
  safe(value ?? '') +
  '" ' +
  options +
  '></label>'
const coords = (i) =>
  '<div class="pair"><button type="button" class="bare" data-remove="' + i + '">Remove</button></div>'
function site(p, i) {
  return (
    '<div class="fields two">' +
    field('Location name', 'name' + i, p.name, 'text', 'maxlength="64" required') +
    field('Address or instructions', 'addr' + i, p.address, 'text', 'maxlength="150"') +
    field('Latitude', 'lat' + i, p.lat, 'number', 'step="any" min="-90" max="90" required') +
    field('Longitude', 'lon' + i, p.lon, 'number', 'step="any" min="-180" max="180" required') +
    '</div>'
  )
}
const recipient = (length) => ({
  name: '',
  address: '',
  lat: '',
  lon: '',
  opens: '08:00',
  closes: '17:00',
  capacity: 10,
  service: 4,
  accepts: Array(length).fill(true),
})
export function openEditor(modal, kind = 'new', seed = null) {
  const record = status()
  let editing = kind === 'edit',
    template = kind === 'sample'
  let spec =
    seed ??
    (editing
      ? asInput(record.shift)
      : template
        ? asInput(sample())
        : {
            schema: 'cratewise/2',
            title: '',
            date: today(),
            release: '09:00',
            delay: 0,
            depot: {},
            crops: [{ name: '', crates: 10 }],
            recipients: [recipient(1)],
            driveMinutes: null,
          })
  function render(focus) {
    const locations = [spec.depot, ...spec.recipients]
    const matrix = spec.driveMinutes
    const html =
      '<form id="editform">' +
      '<fieldset><legend>Pickup</legend>' +
      field('Run title', 'title', spec.title, 'text', 'required maxlength="64"') +
      '<div class="fields">' +
      field('Service date', 'date', spec.date, 'date', 'required') +
      field('Ready at', 'release', spec.release, 'time', 'required') +
      field('Delay (min)', 'delay', spec.delay, 'number', 'min="0" required') +
      '</div>' +
      site(spec.depot, 0) +
      '</fieldset>' +
      '<fieldset><legend>Van load</legend>' +
      spec.crops
        .map(
          (c, i) =>
            '<div class="line">' +
            field('Crop ' + (i + 1), 'crop' + i, c.name, 'text', 'required maxlength="32"') +
            field('Crates', 'p' + i, c.crates, 'number', 'min="0" max="500" required') +
            (spec.crops.length > 1
              ? '<button type="button" class="bare" data-crop="' + i + '">Remove</button>'
              : '') +
            '</div>',
        )
        .join('') +
      (spec.crops.length < 6
        ? '<button type="button" class="bare" id="addCrop">+ Add crop</button>'
        : '') +
      '</fieldset>' +
      '<h3>Recipients</h3><p>Set capacity to zero to close a site. A drop must finish before or at closing.</p>' +
      spec.recipients
        .map(
          (s, i) =>
            '<fieldset><legend>Stop ' +
            (i + 1) +
            '</legend>' +
            site(s, i + 1) +
            '<div class="fields two">' +
            field('Open from', 'open' + i, s.opens, 'time', 'required') +
            field('Closes', 'close' + i, s.closes, 'time', 'required') +
            field('Capacity in crates', 'c' + i, s.capacity, 'number', 'min="0" max="500" required') +
            field('Unload minutes', 'service' + i, s.service, 'number', 'min="1" max="60" required') +
            '</div>' +
            '<div class="checks">' +
            spec.crops
              .map(
                (c, k) =>
                  '<label><input type="checkbox" name="a' +
                  i +
                  '_' +
                  k +
                  '" ' +
                  (s.accepts[k] ? 'checked' : '') +
                  '><span data-label="' +
                  k +
                  '">' +
                  safe(c.name || 'Crop ' + (k + 1)) +
                  '</span></label>',
              )
              .join('') +
            '</div>' +
            (spec.recipients.length > 1 ? coords(i) : '') +
            '</fieldset>',
        )
        .join('') +
      (spec.recipients.length < 6
        ? '<button id="addSite" class="bare" type="button">+ Add recipient</button>'
        : '') +
      '<h3>Driving minutes</h3><p>' +
      (matrix
        ? 'Rows are origins and columns are destinations. P is pickup. Use actual drive minutes, including any detours.'
        : 'Estimated from straight-line distance × 1.35 at 25 km/h. This ignores barriers and traffic. Enter your own matrix to replace these estimates.') +
      '</p>' +
      (matrix
        ? '<div class="scroll"><table><thead><tr><th>From</th>' +
          locations.map((_, j) => '<th>' + (j || 'P') + '</th>').join('') +
          '</tr></thead><tbody>' +
          matrix
            .map(
              (row, i) =>
                '<tr><th>' +
                (i || 'P') +
                '</th>' +
                row
                  .map(
                    (v, j) =>
                      '<td><input aria-label="Drive ' +
                      (i || 'P') +
                      ' to ' +
                      (j || 'P') +
                      '" name="m' +
                      i +
                      '_' +
                      j +
                      '" type="number" value="' +
                      v +
                      '" min="' +
                      (i === j ? 0 : 1) +
                      '" max="600" required ' +
                      (i === j ? 'readonly' : '') +
                      '></td>',
                  )
                  .join('') +
                '</tr>',
            )
            .join('') +
          '</tbody></table></div>'
        : '') +
      '<button type="button" class="bare" id="toggleMatrix">' +
      (matrix ? 'Discard matrix and use estimates' : 'Enter drive matrix') +
      '</button>' +
      '<div class="sticky"><div role="alert" id="error"></div><button class="action primary">' +
      (editing ? 'Update route' : 'Plan run') +
      '</button></div></form>'
    modal(editing ? 'Edit run' : 'Plan a run', html, true)
    const form = $('#editform')
    function collect() {
      const f = new FormData(form)
      const loc = (i) => ({
        name: f.get('name' + i),
        address: f.get('addr' + i),
        lat: f.get('lat' + i) === '' ? '' : +f.get('lat' + i),
        lon: f.get('lon' + i) === '' ? '' : +f.get('lon' + i),
      })
      spec = {
        schema: 'cratewise/2',
        title: f.get('title'),
        date: f.get('date'),
        release: f.get('release'),
        delay: +f.get('delay'),
        depot: loc(0),
        crops: spec.crops.map((_, i) => ({ name: f.get('crop' + i), crates: +f.get('p' + i) })),
        recipients: spec.recipients.map((s, i) => ({
          ...loc(i + 1),
          opens: f.get('open' + i),
          closes: f.get('close' + i),
          capacity: +f.get('c' + i),
          service: +f.get('service' + i),
          accepts: spec.crops.map((_, k) => f.has('a' + i + '_' + k)),
        })),
        driveMinutes:
          matrix?.map((row, i) =>
            row.map((_, j) => (f.get('m' + i + '_' + j) === '' ? '' : +f.get('m' + i + '_' + j))),
          ) ?? null,
      }
    }
    form.oninput = (e) => {
      const k = e.target.name.match(/^crop(\d)$/)?.[1]
      if (k !== undefined)
        form
          .querySelectorAll('[data-label="' + k + '"]')
          .forEach((n) => (n.textContent = e.target.value))
    }
    form.onclick = (e) => {
      const b = e.target.closest('button[type=button]')
      if (!b) return
      collect()
      if (b.id === 'addCrop') {
        spec.crops.push({ name: '', crates: 1 })
        spec.recipients.forEach((s) => s.accepts.push(true))
        return render('[name=crop' + (spec.crops.length - 1) + ']')
      }
      if (b.dataset.crop !== undefined) {
        spec.crops.splice(+b.dataset.crop, 1)
        spec.recipients.forEach((s) => s.accepts.splice(+b.dataset.crop, 1))
        return render('[name=crop0]')
      }
      if (b.id === 'addSite') {
        spec.recipients.push(recipient(spec.crops.length))
        if (spec.driveMinutes) {
          spec.driveMinutes.forEach((r) => r.push(''))
          spec.driveMinutes.push([...spec.driveMinutes.map(() => ''), 0])
        }
        return render('[name=name' + spec.recipients.length + ']')
      }
      if (b.dataset.remove !== undefined) {
        const id = Number(b.dataset.remove)
        spec.recipients.splice(id, 1)
        spec.driveMinutes?.splice(id + 1, 1)
        spec.driveMinutes?.forEach((row) => row.splice(id + 1, 1))
        return render('[name=name1]')
      }
      if (b.id === 'toggleMatrix') {
        spec.driveMinutes = matrix
          ? null
          : locations.map((_, i) => locations.map((_, j) => (i === j ? 0 : '')))
        return render('#toggleMatrix')
      }
    }
    if (focus) $(focus).focus()
    form.onsubmit = (e) => {
      e.preventDefault()
      try {
        collect()
        const d = parseRun(spec)
        if (editing) replace(d, true)
        else start(d, false)
        window.scrollTo(0, 0)
      } catch (err) {
        $('#error').textContent = err.message
      }
    }
  }
  render()
}
export function onboarding(modal) {
  const example = asInput(sample())
  modal(
    'New run',
    '<p>Build your route on this device. Starting another run replaces the current unsaved draft. Saved runs stay in this browser.</p>' +
      '<div class="buttons"><button class="action primary" id="blank">Start blank</button><button class="action" id="duplicate">Copy sample</button></div>' +
      '<h3>Import CSV or JSON</h3><p>Choose a file to review before planning. Use one pickup, up to six crops and up to six recipients on a single day. No address lookup or upload.</p>' +
      '<input id="runFile" type="file" accept=".csv,.json"><p role="alert" id="error"></p>' +
      '<div class="buttons"><button class="action" id="exampleCsv">CSV template</button><button class="action" id="exampleJson">JSON template</button></div>' +
      '<details><summary>How to fill the CSV</summary><p>The first data row is the pickup. Its opening time is the release time. List crops and quantities in its crops cell as in the template. For recipients, use 1|0|1 to accept the first and third crops. Put a row of drive minutes in depot-then-recipient order in every drive_minutes cell or leave the entire column blank to estimate. Use decimal coordinates, local HH:MM times and the same date, title and delay on every row.</p></details>',
  )
  $('#blank').onclick = () => openEditor(modal)
  $('#duplicate').onclick = () => openEditor(modal, 'sample')
  $('#exampleCsv').onclick = () => download('cratewise-template.csv', asCSV(example), 'text/csv')
  $('#exampleJson').onclick = () => download('cratewise-template.json', example)
  $('#runFile').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    try {
      if (file.size > 131072) throw Error('File too large. Use a CSV or JSON under 128 KB.')
      const d = importInput(await file.text())
      if (e.target.isConnected) openEditor(modal, 'new', asInput(d))
    } catch (error) {
      if (e.target.isConnected)
        $('#error').textContent =
          error instanceof SyntaxError
            ? 'Check the JSON syntax, including any crop list inside the CSV.'
            : error.message
    }
  }
}
