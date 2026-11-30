import { ApiError, apiFetch } from './client'
import { jsonResponse, mockApi } from '../test/mockApi'

async function catchError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error('expected the request to fail')
}

describe('apiFetch', () => {
  it('throwsApiErrorWithFieldErrors', async () => {
    mockApi({
      'POST /api/v1/transactions': () =>
        jsonResponse({ message: 'Dữ liệu không hợp lệ', fieldErrors: { amount: 'x' } }, 400),
    })

    const error = await catchError(apiFetch('/transactions', { method: 'POST', body: '{}' }))

    expect(error).toBeInstanceOf(ApiError)
    const apiError = error as ApiError
    expect(apiError.status).toBe(400)
    expect(apiError.message).toBe('Dữ liệu không hợp lệ')
    expect(apiError.fieldErrors.amount).toBe('x')
  })

  it('prefixesApiPath', async () => {
    const calls = mockApi({ 'GET /api/v1/budget': () => ({ dailyLimit: null, monthlyLimit: 5000000 }) })

    const budget = await apiFetch<{ monthlyLimit: number }>('/budget')

    expect(budget.monthlyLimit).toBe(5000000)
    expect(calls).toHaveLength(1)
    expect(calls[0].url.pathname).toBe('/api/v1/budget')
  })

  it('sendsJsonContentTypeOnlyWhenThereIsABody', async () => {
    const calls = mockApi({
      'GET /api/v1/budget': () => ({}),
      'PUT /api/v1/budget': () => ({}),
    })

    await apiFetch('/budget')
    await apiFetch('/budget', { method: 'PUT', body: JSON.stringify({ dailyLimit: 1 }) })

    expect(new Headers(calls[0].init?.headers).get('Content-Type')).toBeNull()
    expect(new Headers(calls[1].init?.headers).get('Content-Type')).toBe('application/json')
    expect(calls[1].body).toEqual({ dailyLimit: 1 })
  })

  it('returnsUndefinedOnNoContent', async () => {
    mockApi({ 'DELETE /api/v1/categories/3': () => new Response(null, { status: 204 }) })

    await expect(apiFetch('/categories/3', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('keepsMessageWithoutFieldErrors', async () => {
    mockApi({ 'DELETE /api/v1/categories/3': () => jsonResponse({ message: 'Chủ đề đang được dùng' }, 409) })

    const error = (await catchError(apiFetch('/categories/3', { method: 'DELETE' }))) as ApiError

    expect(error.status).toBe(409)
    expect(error.message).toBe('Chủ đề đang được dùng')
    expect(error.fieldErrors).toEqual({})
  })

  it('fallsBackToServerErrorWhenBodyIsNotJson', async () => {
    mockApi({
      'GET /api/v1/budget': () => new Response('<html>Bad Gateway</html>', { status: 502 }),
    })

    const error = (await catchError(apiFetch('/budget'))) as ApiError

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(502)
    expect(error.message).toBe('Lỗi máy chủ')
    expect(error.fieldErrors).toEqual({})
  })

  it('fallsBackWhenJsonBodyHasNoMessage', async () => {
    mockApi({ 'GET /api/v1/budget': () => jsonResponse({ error: 'boom' }, 500) })

    const error = (await catchError(apiFetch('/budget'))) as ApiError

    expect(error.status).toBe(500)
    expect(error.message).toBe('Lỗi máy chủ')
    expect(error.fieldErrors).toEqual({})
  })

  it('throwsApiErrorWhenASuccessfulResponseIsNotJson', async () => {
    mockApi({ 'GET /api/v1/budget': () => new Response('<html>index</html>', { status: 200 }) })

    const error = (await catchError(apiFetch('/budget'))) as ApiError

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(200)
    expect(error.message).toBe('Lỗi máy chủ')
  })

  it('throwsApiErrorWhenTheServerIsUnreachable', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))

    const error = (await catchError(apiFetch('/budget'))) as ApiError

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.message).toBe('Không kết nối được máy chủ')
    expect(error.fieldErrors).toEqual({})
  })
})
