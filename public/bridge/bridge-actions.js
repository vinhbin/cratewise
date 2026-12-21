import { register } from '../site-actions.js'
import { defaults } from '../solver.js'
// A new public fixture on every call. Never access a dispatcher's tab or storage.
export const registerActions = (actions) => register(actions, () => structuredClone(defaults), true)
