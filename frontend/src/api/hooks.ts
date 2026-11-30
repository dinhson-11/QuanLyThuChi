import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { Period } from '../lib/dates'
import { apiFetch, type ApiError } from './client'
import type {
  Budget,
  Category,
  CategoryRequest,
  SaveResult,
  Summary,
  Transaction,
  TransactionRequest,
} from './types'

export interface TransactionParams {
  from: string
  to: string
  categoryId?: number
}

/** `PUT` when an id is given, `POST` otherwise. */
interface SaveVariables<T> {
  id?: number
  body: T
}

function jsonBody(method: 'POST' | 'PUT', body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) }
}

/** Marks the given query keys stale; active queries refetch in the background. */
function refresh(client: QueryClient, ...keys: string[]): void {
  for (const key of keys) {
    void client.invalidateQueries({ queryKey: [key] })
  }
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  })
}

export function useTransactions(params: TransactionParams) {
  return useQuery({
    queryKey: ['transactions', params],
    queryFn: () => {
      const query = new URLSearchParams({ from: params.from, to: params.to })
      if (params.categoryId != null) {
        query.set('categoryId', String(params.categoryId))
      }
      return apiFetch<Transaction[]>(`/transactions?${query}`)
    },
  })
}

export function useSummary(period: Period, date: string) {
  return useQuery({
    queryKey: ['summary', period, date],
    queryFn: () => apiFetch<Summary>(`/summary?${new URLSearchParams({ period, date })}`),
  })
}

export function useBudget() {
  return useQuery({
    queryKey: ['budget'],
    queryFn: () => apiFetch<Budget>('/budget'),
  })
}

export function useSaveTransaction() {
  const client = useQueryClient()
  return useMutation<SaveResult, ApiError, SaveVariables<TransactionRequest>>({
    mutationFn: ({ id, body }) =>
      id == null
        ? apiFetch<SaveResult>('/transactions', jsonBody('POST', body))
        : apiFetch<SaveResult>(`/transactions/${id}`, jsonBody('PUT', body)),
    onSuccess: () => refresh(client, 'transactions', 'summary'),
  })
}

export function useDeleteTransaction() {
  const client = useQueryClient()
  return useMutation<SaveResult, ApiError, number>({
    mutationFn: (id) => apiFetch<SaveResult>(`/transactions/${id}`, { method: 'DELETE' }),
    onSuccess: () => refresh(client, 'transactions', 'summary'),
  })
}

export function useSaveCategory() {
  const client = useQueryClient()
  return useMutation<Category, ApiError, SaveVariables<CategoryRequest>>({
    mutationFn: ({ id, body }) =>
      id == null
        ? apiFetch<Category>('/categories', jsonBody('POST', body))
        : apiFetch<Category>(`/categories/${id}`, jsonBody('PUT', body)),
    onSuccess: () => refresh(client, 'categories', 'summary'),
  })
}

export function useDeleteCategory() {
  const client = useQueryClient()
  return useMutation<void, ApiError, number>({
    mutationFn: (id) => apiFetch<void>(`/categories/${id}`, { method: 'DELETE' }),
    onSuccess: () => refresh(client, 'categories', 'summary'),
  })
}

export function useUpdateBudget() {
  const client = useQueryClient()
  return useMutation<Budget, ApiError, Budget>({
    mutationFn: (budget) => apiFetch<Budget>('/budget', jsonBody('PUT', budget)),
    onSuccess: () => refresh(client, 'budget', 'summary'),
  })
}
