import { apiFetch } from '../api/client'
import { jsonResponse, mockApi } from './mockApi'

describe('mockApi', () => {
  it('matchesOnMethodAndPathnameIgnoringTheQueryString', async () => {
    const calls = mockApi({
      'GET /api/v1/summary': (url) => ({ date: url.searchParams.get('date') }),
    })

    const result = await apiFetch<{ date: string }>('/summary?period=DAY&date=2026-11-30')

    expect(result.date).toBe('2026-11-30')
    expect(calls).toHaveLength(1)
    expect(calls[0].method).toBe('GET')
    expect(calls[0].url.pathname + calls[0].url.search).toBe('/api/v1/summary?period=DAY&date=2026-11-30')
  })

  it('distinguishesMethodsOnTheSamePath', async () => {
    mockApi({
      'GET /api/v1/budget': () => ({ from: 'get' }),
      'PUT /api/v1/budget': () => ({ from: 'put' }),
    })

    expect(await apiFetch('/budget')).toEqual({ from: 'get' })
    expect(await apiFetch('/budget', { method: 'PUT', body: '{}' })).toEqual({ from: 'put' })
  })

  it('recordsTheParsedJsonBody', async () => {
    const calls = mockApi({ 'POST /api/v1/categories': () => jsonResponse({ id: 1 }, 201) })

    await apiFetch('/categories', { method: 'POST', body: JSON.stringify({ name: 'Ăn uống' }) })

    expect(calls[0].body).toEqual({ name: 'Ăn uống' })
  })

  it('answersUndefinedWithNoContent', async () => {
    mockApi({ 'DELETE /api/v1/categories/1': () => undefined })

    await expect(apiFetch('/categories/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('failsLoudlyWhenNoHandlerMatches', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const calls = mockApi({ 'GET /api/v1/budget': () => ({}) })

    await expect(apiFetch('/categories')).rejects.toMatchObject({
      status: 500,
      message: expect.stringContaining('GET /api/v1/categories'),
    })
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('GET /api/v1/categories'))
    expect(calls).toHaveLength(1)
    consoleError.mockRestore()
  })
})
