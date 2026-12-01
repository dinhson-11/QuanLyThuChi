import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { jsonResponse, mockApi } from '../test/mockApi'
import {
  useBudget,
  useCategories,
  useDeleteCategory,
  useDeleteTransaction,
  useSaveCategory,
  useSaveTransaction,
  useSummary,
  useTransactions,
  useUpdateBudget,
} from './hooks'
import type { Category, CategoryRequest, SaveResult, Summary, TransactionRequest } from './types'

const category: Category = {
  id: 7,
  name: 'Ăn uống',
  icon: '🍜',
  type: 'EXPENSE',
  sortOrder: 1,
  hidden: false,
  monthlyLimit: null,
  transactionCount: 0,
}
const summary: Summary = {
  period: 'DAY',
  from: '2026-11-30',
  to: '2026-11-30',
  openingBalance: 0,
  totalIncome: 0,
  totalExpense: 0,
  balance: 0,
  budget: null,
  expenseByCategory: [],
  incomeByCategory: [],
  rows: [],
}
const saved: SaveResult = { transaction: null, warnings: [] }
const transactionBody: TransactionRequest = { amount: 185000, categoryId: 7, date: '2026-11-30', description: null }
const categoryBody: CategoryRequest = { name: 'Ăn uống', icon: '🍜', type: 'EXPENSE', monthlyLimit: null, hidden: false }

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

/** Mounts every query once so a mutation's invalidation shows up as extra GET calls. */
function mountAll() {
  const calls = mockApi({
    'GET /api/v1/categories': () => [category],
    'GET /api/v1/transactions': () => [],
    'GET /api/v1/summary': () => summary,
    'GET /api/v1/budget': () => ({ dailyLimit: null, monthlyLimit: null }),
    'POST /api/v1/transactions': () => jsonResponse(saved, 201),
    'PUT /api/v1/transactions/5': () => saved,
    'DELETE /api/v1/transactions/5': () => saved,
    'POST /api/v1/categories': () => jsonResponse(category, 201),
    'PUT /api/v1/categories/7': () => category,
    'DELETE /api/v1/categories/7': () => new Response(null, { status: 204 }),
    'PUT /api/v1/budget': () => ({ dailyLimit: 200000, monthlyLimit: null }),
  })
  const view = renderHook(
    () => ({
      categories: useCategories(),
      transactions: useTransactions({ from: '2026-11-01', to: '2026-11-30' }),
      summary: useSummary('MONTH', '2026-11-30'),
      budget: useBudget(),
      saveTransaction: useSaveTransaction(),
      deleteTransaction: useDeleteTransaction(),
      saveCategory: useSaveCategory(),
      deleteCategory: useDeleteCategory(),
      updateBudget: useUpdateBudget(),
    }),
    { wrapper },
  )
  return { calls, view }
}

async function loaded(view: ReturnType<typeof mountAll>['view']) {
  await waitFor(() => {
    const { categories, transactions, summary, budget } = view.result.current
    expect([categories, transactions, summary, budget].every((q) => q.isSuccess)).toBe(true)
  })
}

function reads(calls: ReturnType<typeof mountAll>['calls']): string[] {
  return calls.filter((c) => c.method === 'GET').map((c) => c.url.pathname.replace('/api/v1/', ''))
}

describe('query hooks', () => {
  it('requestTheMatchingEndpoints', async () => {
    const { calls, view } = mountAll()
    await loaded(view)

    const urls = calls.map((c) => c.url.pathname + c.url.search).sort()
    expect(urls).toEqual([
      '/api/v1/budget',
      '/api/v1/categories',
      '/api/v1/summary?period=MONTH&date=2026-11-30',
      '/api/v1/transactions?from=2026-11-01&to=2026-11-30',
    ])
    expect(view.result.current.categories.data).toEqual([category])
  })

  it('sendsCategoryIdToTransactionsOnlyWhenGiven', async () => {
    const calls = mockApi({ 'GET /api/v1/transactions': () => [] })

    const { result } = renderHook(() => useTransactions({ from: '2026-11-01', to: '2026-11-30', categoryId: 7 }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(calls[0].url.searchParams.get('categoryId')).toBe('7')
  })
})

describe('mutation hooks', () => {
  it('createsATransactionWithPostAndRefreshesTransactionsAndSummaryOnly', async () => {
    const { calls, view } = mountAll()
    await loaded(view)
    calls.length = 0

    let result: SaveResult | undefined
    await act(async () => {
      result = await view.result.current.saveTransaction.mutateAsync({ body: transactionBody })
    })

    expect(result).toEqual(saved)
    expect(calls[0].method).toBe('POST')
    expect(calls[0].url.pathname).toBe('/api/v1/transactions')
    expect(calls[0].body).toEqual(transactionBody)
    await waitFor(() => expect(reads(calls).sort()).toEqual(['summary', 'transactions']))
  })

  it('updatesATransactionWithPutWhenAnIdIsGiven', async () => {
    const { calls, view } = mountAll()
    await loaded(view)
    calls.length = 0

    await act(async () => {
      await view.result.current.saveTransaction.mutateAsync({ id: 5, body: transactionBody })
    })

    expect(calls[0].method).toBe('PUT')
    expect(calls[0].url.pathname).toBe('/api/v1/transactions/5')
    await waitFor(() => expect(reads(calls).sort()).toEqual(['summary', 'transactions']))
  })

  it('deletesATransactionAndRefreshesTransactionsAndSummary', async () => {
    const { calls, view } = mountAll()
    await loaded(view)
    calls.length = 0

    let result: SaveResult | undefined
    await act(async () => {
      result = await view.result.current.deleteTransaction.mutateAsync(5)
    })

    expect(result).toEqual(saved)
    expect(calls[0].method).toBe('DELETE')
    expect(calls[0].url.pathname).toBe('/api/v1/transactions/5')
    await waitFor(() => expect(reads(calls).sort()).toEqual(['summary', 'transactions']))
  })

  it('createsAndUpdatesCategoriesAndRefreshesCategoriesAndSummary', async () => {
    const { calls, view } = mountAll()
    await loaded(view)
    calls.length = 0

    await act(async () => {
      await view.result.current.saveCategory.mutateAsync({ body: categoryBody })
      await view.result.current.saveCategory.mutateAsync({ id: 7, body: categoryBody })
    })

    const writes = calls.filter((c) => c.method !== 'GET')
    expect(writes.map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      'POST /api/v1/categories',
      'PUT /api/v1/categories/7',
    ])
    expect(writes[1].body).toEqual(categoryBody)
    await waitFor(() => expect(new Set(reads(calls))).toEqual(new Set(['categories', 'summary'])))
  })

  it('deletesACategoryAndResolvesWithoutABody', async () => {
    const { calls, view } = mountAll()
    await loaded(view)
    calls.length = 0

    let result: unknown = 'unset'
    await act(async () => {
      result = await view.result.current.deleteCategory.mutateAsync(7)
    })

    expect(result).toBeUndefined()
    expect(calls[0].method).toBe('DELETE')
    await waitFor(() => expect(new Set(reads(calls))).toEqual(new Set(['categories', 'summary'])))
  })

  it('updatesTheBudgetAndRefreshesBudgetAndSummary', async () => {
    const { calls, view } = mountAll()
    await loaded(view)
    calls.length = 0

    await act(async () => {
      await view.result.current.updateBudget.mutateAsync({ dailyLimit: 200000, monthlyLimit: null })
    })

    expect(calls[0].method).toBe('PUT')
    expect(calls[0].url.pathname).toBe('/api/v1/budget')
    expect(calls[0].body).toEqual({ dailyLimit: 200000, monthlyLimit: null })
    await waitFor(() => expect(new Set(reads(calls))).toEqual(new Set(['budget', 'summary'])))
  })

  it('exposesFieldErrorsOfAFailedSave', async () => {
    mockApi({
      'POST /api/v1/transactions': () =>
        jsonResponse({ message: 'Dữ liệu không hợp lệ', fieldErrors: { amount: 'Nhập số tiền' } }, 400),
    })
    const { result } = renderHook(() => useSaveTransaction(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({ body: transactionBody }).catch(() => undefined)
    })

    await waitFor(() => expect(result.current.error?.fieldErrors.amount).toBe('Nhập số tiền'))
  })
})
