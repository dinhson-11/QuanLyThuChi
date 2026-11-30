const API_PREFIX = '/api/v1'

const NETWORK_ERROR = 'Không kết nối được máy chủ'
const SERVER_ERROR = 'Lỗi máy chủ'

/** Every failed call ends up as one of these, whatever the cause: validation, 404/409, a proxy page or no network. */
export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readFieldErrors(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return {}
  }
  const fieldErrors: Record<string, string> = {}
  for (const [field, message] of Object.entries(value)) {
    if (typeof message === 'string') {
      fieldErrors[field] = message
    }
  }
  return fieldErrors
}

/** Builds an ApiError from the body of a failed response; a body that is not the backend's JSON gets a fallback. */
async function toApiError(response: Response): Promise<ApiError> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    return new ApiError(response.status, SERVER_ERROR)
  }
  if (!isRecord(body) || typeof body.message !== 'string' || body.message === '') {
    return new ApiError(response.status, SERVER_ERROR)
  }
  return new ApiError(response.status, body.message, readFieldErrors(body.fieldErrors))
}

/** Calls `/api/v1{path}`. A body is sent as JSON (the caller stringifies it); 204 or an empty body gives `undefined`. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body != null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(API_PREFIX + path, { ...init, headers })
  } catch {
    throw new ApiError(0, NETWORK_ERROR)
  }

  if (!response.ok) {
    throw await toApiError(response)
  }
  const text = await response.text()
  if (text === '') {
    return undefined as T
  }
  try {
    return JSON.parse(text) as T
  } catch {
    throw new ApiError(response.status, SERVER_ERROR)
  }
}
