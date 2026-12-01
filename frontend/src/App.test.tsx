import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { mockApi } from './test/mockApi'
import { renderWithProviders } from './test/utils'

const ENTRY_HEADING = /^Hôm nay \d{2}\/\d{2}\/\d{4}$/
const VIEW_HEADING = /^Tháng \d{1,2}\/\d{4}$/

const EMPTY_SUMMARY = {
  period: 'MONTH',
  from: '2026-11-01',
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

describe('App', () => {
  // The entry, view and settings pages load their data on mount; answer every call they make.
  beforeEach(() => {
    mockApi({
      'GET /api/v1/budget': () => ({ dailyLimit: null, monthlyLimit: null }),
      'GET /api/v1/categories': () => [],
      'GET /api/v1/transactions': () => [],
      'GET /api/v1/summary': () => EMPTY_SUMMARY,
    })
  })

  it('rendersNavLinks', () => {
    renderWithProviders(<App />)

    const nav = screen.getByRole('navigation')
    expect(screen.getByRole('link', { name: 'Nhập' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Xem' })).toHaveAttribute('href', '/xem')
    expect(screen.getByRole('link', { name: 'Cài đặt' })).toHaveAttribute('href', '/cai-dat')
    expect(nav.querySelectorAll('a')).toHaveLength(3)
  })

  it('showsTheEntryPageAtTheRootAndMarksItsLinkCurrent', () => {
    renderWithProviders(<App />)

    expect(screen.getByRole('heading', { name: ENTRY_HEADING })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Nhập' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Xem' })).not.toHaveAttribute('aria-current')
  })

  it('navigatesBetweenThePages', async () => {
    const user = userEvent.setup()
    renderWithProviders(<App />)

    await user.click(screen.getByRole('link', { name: 'Xem' }))
    expect(screen.getByRole('heading', { name: VIEW_HEADING })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem' })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('link', { name: 'Cài đặt' }))
    expect(screen.getByRole('heading', { name: 'Cài đặt' })).toBeInTheDocument()
  })

  it('opensTheRouteGivenByTheUrl', () => {
    renderWithProviders(<App />, { route: '/cai-dat' })

    expect(screen.getByRole('heading', { name: 'Cài đặt' })).toBeInTheDocument()
  })

  it('sendsUnknownUrlsToTheEntryPage', () => {
    renderWithProviders(<App />, { route: '/khong-co' })

    expect(screen.getByRole('heading', { name: ENTRY_HEADING })).toBeInTheDocument()
  })
})
