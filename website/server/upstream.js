import { setTimeout as sleep } from 'node:timers/promises'

// A sleeping free instance can answer with a startup page before Express is ready.
// Retry only safe reads. An application JSON response is always authoritative.
export async function requestBackend(url, options, request = fetch, pause = sleep) {
  const safe = ['GET', 'HEAD'].includes(options.method)
  const signal = AbortSignal.timeout(90000)
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await request(url, { ...options, signal, redirect:'error' })
      if (response.headers.get('content-type')?.includes('application/json')) return response
      await response.body?.cancel()
      if (!safe || attempt >= 18 || ![200, 502, 503, 504].includes(response.status))
        throw new Error('Invalid API response')
    } catch (error) {
      if (!safe || signal.aborted || attempt >= 18 || !(error instanceof TypeError)) throw error
    }
    await pause(Math.min(5000, 1000 * (attempt + 1)), undefined, {signal})
  }
}
