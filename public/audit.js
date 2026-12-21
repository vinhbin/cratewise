import { Engine } from './runtime/index.js'

// A bounded decision policy for two tasks. It has no API key, free-text parser,
// or network client. The runtime still resolves the graph, limits tool access,
// validates arguments and dispatches each action like it does for an LLM.
export async function audit(goal = 'closures') {
  const engine = new Engine({
    originUrl: new URL('./', import.meta.url).href,
    sandboxWorkerUrl: new URL('./runtime/sandbox-worker.js', import.meta.url).href,
  })
  await engine.loadTop()
  let serial = 0
  const steps = []
  const call = (name, args = {}) => {
    steps.push(
      name + (args.id ? ' #' + args.id : args.delay !== undefined ? ' +' + args.delay + ' min' : ''),
    )
    return {
      id: 'cw_' + ++serial,
      type: 'function',
      function: { name, arguments: JSON.stringify(args) },
    }
  }
  const invoke = (...toolCalls) => ({ content: '', toolCalls, finishReason: 'tool_calls' })
  const done = (output) => ({ content: JSON.stringify(output), toolCalls: [], finishReason: 'stop' })
  engine.top.llm = {
    baseUrl: 'browser://cratewise',
    async chat({ messages, tools }) {
      const names = tools.map((t) => t.function.name)
      const results = messages
        .filter((m) => m.role === 'tool')
        .map((m) => {
          const body = JSON.parse(m.content)
          if (body.status && body.status !== 'succeeded') throw Error('Tool failed')
          return m.name.startsWith('website_') ? body.result : JSON.parse(body.text)
        })
      if (names.includes('route_analyst')) {
        if (goal === 'delay') {
          if (!results.length) return invoke(call('website_inspect_shift'))
          if (results.length === 1)
            return invoke(
              call('route_analyst', { request: 'Find the last departure that preserves coverage.' }),
            )
          return done(results[1])
        }
        if (!results.length)
          return invoke(call('route_analyst', { request: 'Compare both route orders.' }))
        if (results.length === 1 && results[0].optimal.placed > 0)
          return invoke(call('capacity_analyst', { request: 'Measure each active pantry closure.' }))
        return done({ comparison: results[0], closures: results[1] || [] })
      }
      if (names.includes('website_compare_routes')) {
        if (!results.length) return invoke(call('website_compare_routes'))
        if (goal !== 'delay') return done(results[0])
        // All receivers are open at release time. With only closing deadlines,
        // the number of crates placeable cannot increase when departing later.
        const target = results[0].optimal.placed
        let low = results[0].delay,
          high = 61
        const initial = low
        const trials = results.map((r, i) => {
          if (i > 0) {
            const mid = Math.floor((low + high) / 2)
            if (r.optimal.placed === target) low = mid
            else high = mid
          }
          return { time: r.departure, placed: r.optimal.placed }
        })
        if (target && high - low > 1)
          return invoke(call('website_compare_routes', { delay: Math.floor((low + high) / 2) }))
        return done({ target, initial, latest: low, trials })
      }
      if (!names.includes('website_test_closure')) throw Error('Missing capacity analyst')
      if (!results.length) return invoke(call('website_inspect_shift'))
      const active = results[0].sites.filter((s) => s.capacity > 0)
      if (results.length === 1 && active.length)
        return invoke(...active.map((s) => call('website_test_closure', { id: s.id })))
      return done(results.slice(1).sort((a, b) => b.lost - a.lost || a.id - b.id))
    },
  }
  const result = await engine.runTurn(
    goal === 'delay'
      ? 'Determine the latest departure preserving placements.'
      : 'Assess coverage and rank the consequences of single-site closures.',
  )
  return { ...JSON.parse(result.text), steps }
}
