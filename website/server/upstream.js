import { setTimeout as sleep } from 'node:timers/promises'

// A sleeping free instance can answer with a startup page before Express is ready.
// Retry only safe reads. An application JSON response is always authoritative.
export async function requestBackend(url, options, request = fetch, pause = sleep) {
  const safe = ['GET', 'HEAD'].includes(options.method)
  // Bound foreground work. The browser can recover safe reads in the background.
  const signal = AbortSignal.timeout(safe ? 6500 : 10000)
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await request(url, { ...options, signal, redirect:'error' })
      if (response.headers.get('content-type')?.includes('application/json')) return response
      await response.body?.cancel()
      if (!safe || attempt >= 2 || ![200, 502, 503, 504].includes(response.status))
        throw new Error('Invalid API response')
    } catch (error) {
      if (!safe || signal.aborted || attempt >= 2 || !(error instanceof TypeError)) throw error
    }
    await pause(400 * (attempt + 1), undefined, {signal})
  }
}
