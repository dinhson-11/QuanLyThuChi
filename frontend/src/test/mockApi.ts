/** A request that reached the mocked `fetch`; `url` keeps the query string so tests can assert on it. */
export interface MockCall {
  method: string
  url: URL
  init?: RequestInit
  /** The JSON body, parsed; `undefined` when the request had none. */
  body: unknown
}

/** Returns a plain value (sent as JSON, 200), `undefined` (204) or a ready-made `Response`. */
export type MockHandler = (url: URL, init?: RequestInit) => unknown | Response

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function toUrl(input: RequestInfo | URL): URL {
  const raw = input instanceof Request ? input.url : String(input)
  return new URL(raw, 'http://localhost')
}

function parseBody(init?: RequestInit): unknown {
  return typeof init?.body === 'string' && init.body !== '' ? JSON.parse(init.body) : undefined
}

/**
 * Replaces `fetch` with handlers keyed by `"METHOD /pathname"`, e.g. `"GET /api/v1/summary"`; the query string is
 * ignored for matching. A request without a handler gets a 500 naming it, so a missing handler is easy to spot.
 * Returns the live list of requests made so far. `vi.unstubAllGlobals()` (run after every test) undoes it.
 */
export function mockApi(handlers: Record<string, MockHandler>): MockCall[] {
  const calls: MockCall[] = []

  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = toUrl(input)
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    const key = `${method} ${url.pathname}`
    calls.push({ method, url, init, body: parseBody(init) })

    const handler = handlers[key]
    if (!handler) {
      const message = `mockApi: no handler for ${key}`
      console.error(message)
      return jsonResponse({ message, fieldErrors: {} }, 500)
    }
    const result = handler(url, init)
    if (result instanceof Response) {
      return result
    }
    return result === undefined ? new Response(null, { status: 204 }) : jsonResponse(result)
  })

  return calls
}
