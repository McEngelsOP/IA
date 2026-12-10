function requestBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined
  try {
    const body = req.body
    return typeof body === 'string' ? body : JSON.stringify(body)
  } catch {
    // Vercel can throw while parsing req.body. Let the Fetch handler apply its
    // existing invalid-JSON response after checking authentication.
    return '{'
  }
}

// Keep the existing Vercel entry points usable while Cloudflare is validated.
export function vercelHandler(handle) {
  return async function handler(req, res) {
    const headers = new Headers()
    for (const [name, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value)
    }
    const request = new Request(new URL(req.url, 'http://localhost'), {
      method: req.method, headers, body: requestBody(req)
    })
    const response = await handle(request, process.env)
    for (const [name, value] of response.headers) res.setHeader(name, value)
    res.statusCode = response.status
    res.end(await response.text())
  }
}
