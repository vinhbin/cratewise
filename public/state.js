import { defaults, validate } from './solver.js'
let data = structuredClone(defaults)
export const read = () => structuredClone(data)
export function replace(next) {
  validate(next)
  data = structuredClone(next)
  window.dispatchEvent(new Event('shiftchange'))
}
