import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import { ToastProvider } from '../components/Toasts'

/** Renders `ui` inside the providers the app has: a fresh QueryClient (no retries), a router and the toasts. */
export function renderWithProviders(ui: ReactElement, { route = '/' }: { route?: string } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...result, queryClient }
}

/** Refetches the queries under `key` and lets the page react to the result, a failed one included. */
export async function refetchAndSettle(queryClient: QueryClient, key: string) {
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: [key] })
    // react-query tells the components about a result from a timer, a moment after the fetch itself is done.
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}
