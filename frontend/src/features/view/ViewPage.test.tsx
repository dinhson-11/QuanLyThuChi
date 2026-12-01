import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import type { CategoryAmount, PeriodRow, SaveResult, Summary, Transaction } from '../../api/types'
import type { Period } from '../../lib/dates'
import { todayIso } from '../../lib/dates'
import { jsonResponse, mockApi, type MockHandler } from '../../test/mockApi'
import { refetchAndSettle, renderWithProviders } from '../../test/utils'
import ViewPage from './ViewPage'

function category(overrides: Partial<CategoryAmount>): CategoryAmount {
  return { categoryId: 1, name: 'Ăn uống', icon: '🍜', amount: 0, percent: 0, monthlyLimit: null, status: null, ...overrides }
}

const expenseByCategory: CategoryAmount[] = [
  category({ categoryId: 1, name: 'Ăn uống', icon: '🍜', amount: 2310000, percent: 36, monthlyLimit: 2000000, status: 'OVER' }),
  category({ categoryId: 3, name: 'Nhà cửa', icon: '🏠', amount: 1800000, percent: 28 }),
  category({ categoryId: 4, name: 'Mua sắm', icon: '🛍', amount: 1150000, percent: 18 }),
  category({ categoryId: 2, name: 'Đi lại', icon: '🛵', amount: 640000, percent: 10 }),
  category({ categoryId: 6, name: 'Giải trí', icon: '🎮', amount: 520000, percent: 8 }),
]

const incomeByCategory: CategoryAmount[] = [
  category({ categoryId: 5, name: 'Lương', icon: '💰', amount: 15000000, percent: 100 }),
]

function summary(overrides: Partial<Summary>): Summary {
  return {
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
    ...overrides,
  }
}

const monthRows: PeriodRow[] = [
  { date: '2026-11-30', count: 3, expense: 185000, income: 0, balance: 8580000, overBudget: false },
  { date: '2026-11-28', count: 5, expense: 1150000, income: 0, balance: 8765000, overBudget: true },
]

const monthSummary = (overrides: Partial<Summary> = {}) =>
  summary({
    totalIncome: 15000000,
    totalExpense: 6420000,
    balance: 8580000,
    budget: { limit: 6000000, spent: 6420000, status: 'OVER' },
    expenseByCategory,
    incomeByCategory,
    rows: monthRows,
    ...overrides,
  })

const yearSummary = (overrides: Partial<Summary> = {}) =>
  summary({
    period: 'YEAR',
    from: '2026-01-01',
    to: '2026-12-31',
    totalIncome: 30000000,
    totalExpense: 9000000,
    balance: 21000000,
    expenseByCategory: [category({ categoryId: 1, name: 'Ăn uống', amount: 9000000, percent: 100 })],
    rows: [
      { date: '2026-11-01', count: 12, expense: 6420000, income: 15000000, balance: 8330000, overBudget: false },
      { date: '2026-10-01', count: 8, expense: 2580000, income: 0, balance: -250000, overBudget: true },
    ],
    ...overrides,
  })

const daySummary = (overrides: Partial<Summary> = {}) =>
  summary({
    period: 'DAY',
    from: '2026-11-28',
    to: '2026-11-28',
    totalExpense: 1150000,
    balance: -1150000,
    budget: { limit: 1000000, spent: 1150000, status: 'OVER' },
    expenseByCategory: [category({ categoryId: 4, name: 'Mua sắm', icon: '🛍', amount: 1150000, percent: 100 })],
    ...overrides,
  })

function summaryFor(period: Period): Summary {
  return { DAY: daySummary(), MONTH: monthSummary(), YEAR: yearSummary() }[period]
}

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 42,
    amount: 45000,
    categoryId: 1,
    categoryName: 'Ăn uống',
    categoryIcon: '🍜',
    type: 'EXPENSE',
    date: '2026-11-28',
    description: 'Phở Thìn',
    createdAt: '2026-11-28T05:00:00Z',
    ...overrides,
  }
}

const saved = (warnings: SaveResult['warnings'] = []): SaveResult => ({ transaction: null, warnings })

/** Shows where the page navigated to when it leaves `/xem` (the entry page is not part of these tests). */
function LocationProbe() {
  const { pathname, search } = useLocation()
  return <p data-testid="location">{`${pathname}${search}`}</p>
}

/** Registers every endpoint the page reads; `extra` adds or overrides handlers. */
function setup(
  route: string,
  {
    summaryOf = summaryFor as (period: Period, url: URL) => Summary,
    transactions = [] as Transaction[],
    extra = {} as Record<string, MockHandler>,
  } = {},
) {
  const calls = mockApi({
    'GET /api/v1/summary': (url) => summaryOf(url.searchParams.get('period') as Period, url),
    'GET /api/v1/transactions': () => transactions,
    ...extra,
  })
  const view = renderWithProviders(
    <Routes>
      <Route path="/xem" element={<ViewPage />} />
      <Route path="*" element={<LocationProbe />} />
    </Routes>,
    { route },
  )
  return { calls, ...view }
}

type Calls = ReturnType<typeof setup>['calls']
const requests = (calls: Calls, path: string) => calls.filter((call) => call.method === 'GET' && call.url.pathname === path)
const summaryRequests = (calls: Calls) => requests(calls, '/api/v1/summary')
const transactionRequests = (calls: Calls) => requests(calls, '/api/v1/transactions')
const lastSummary = (calls: Calls) => summaryRequests(calls).at(-1)!.url.searchParams
/** Waits until the newest summary request is for `period` and `date`. */
const expectSummary = (calls: Calls, period: Period, date: string) =>
  waitFor(() => {
    expect(lastSummary(calls).get('period')).toBe(period)
    expect(lastSummary(calls).get('date')).toBe(date)
  })

/** The summary cell whose label is `label` (the cell is the label's parent). */
const cell = (label: string) => screen.getByText(label).parentElement!

const MONTH_ROUTE = '/xem?kieu=thang&ngay=2026-11-30'

describe('ViewPage', () => {
  it('rendersTitleAndTotals', async () => {
    setup(MONTH_ROUTE)

    expect(screen.getByRole('heading', { level: 1, name: 'Tháng 11/2026' })).toBeInTheDocument()
    // The income category "Lương" repeats the income total further down, so look in the totals only.
    const totals = within(await screen.findByRole('region', { name: 'Tổng hợp' }))
    expect(totals.getByText('15.000.000đ')).toBeInTheDocument()
    expect(totals.getByText('6.420.000đ')).toBeInTheDocument()
    expect(totals.getByText('8.580.000đ')).toBeInTheDocument()
  })

  it('expenseCellShowsBudgetAndTurnsRedWhenOver', async () => {
    setup(MONTH_ROUTE)

    const expense = await waitFor(() => {
      const chi = cell('Chi')
      expect(chi).toHaveTextContent('6.420.000đ / NS 6.000.000đ')
      return chi
    })
    expect(expense).toHaveClass('over')
    expect(cell('Thu')).not.toHaveClass('over')
  })

  it('expenseCellStaysUnredWhenTheBudgetIsOnlyNearlyReached', async () => {
    setup(MONTH_ROUTE, {
      summaryOf: () => monthSummary({ budget: { limit: 8000000, spent: 6420000, status: 'WARNING' } }),
    })

    await waitFor(() => expect(cell('Chi')).toHaveTextContent('6.420.000đ / NS 8.000.000đ'))
    expect(cell('Chi')).not.toHaveClass('over')
  })

  it('expenseCellOmitsTheBudgetSuffixWhenThereIsNoBudget', async () => {
    setup('/xem?kieu=nam&ngay=2026-11-30')

    await waitFor(() => expect(cell('Chi')).toHaveTextContent('9.000.000đ'))
    expect(cell('Chi')).not.toHaveTextContent('NS')
  })

  it('negativeBalanceRed', async () => {
    setup(MONTH_ROUTE, { summaryOf: () => monthSummary({ totalIncome: 100000, totalExpense: 150000, balance: -50000 }) })

    await waitFor(() => expect(cell('Còn dư')).toHaveTextContent('-50.000đ'))
    expect(cell('Còn dư')).toHaveClass('neg')
  })

  it('positiveBalanceIsNotRed', async () => {
    setup(MONTH_ROUTE)

    await waitFor(() => expect(cell('Còn dư')).toHaveTextContent('8.580.000đ'))
    expect(cell('Còn dư')).not.toHaveClass('neg')
  })

  it('showsTheOpeningBalanceWithALabelForEachView', async () => {
    const opening = (period: Period) => ({ ...summaryFor(period), openingBalance: 1500000 })
    setup(MONTH_ROUTE, { summaryOf: opening })
    await waitFor(() => expect(cell('Dư đầu tháng')).toHaveTextContent('1.500.000đ'))
  })

  it('labelsTheOpeningBalanceOfADay', async () => {
    setup('/xem?kieu=ngay&ngay=2026-11-28', { summaryOf: () => daySummary({ openingBalance: 9730000 }) })
    await waitFor(() => expect(cell('Dư đầu ngày')).toHaveTextContent('9.730.000đ'))
  })

  it('labelsTheOpeningBalanceOfAYear', async () => {
    setup('/xem?kieu=nam&ngay=2026-11-30', { summaryOf: () => yearSummary({ openingBalance: 5000000 }) })
    await waitFor(() => expect(cell('Dư đầu năm')).toHaveTextContent('5.000.000đ'))
  })

  it('negativeOpeningBalanceIsRed', async () => {
    setup(MONTH_ROUTE, { summaryOf: () => monthSummary({ openingBalance: -300000 }) })

    await waitFor(() => expect(cell('Dư đầu tháng')).toHaveTextContent('-300.000đ'))
    expect(cell('Dư đầu tháng')).toHaveClass('neg')
  })

  describe('navigation', () => {
    it('prevNavigatesToPreviousMonth', async () => {
      const user = userEvent.setup()
      const { calls } = setup(MONTH_ROUTE)

      await user.click(screen.getByRole('button', { name: '◀' }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Tháng 10/2026' })).toBeInTheDocument()
      await expectSummary(calls, 'MONTH', '2026-10-01')
    })

    it('nextNavigatesToNextMonth', async () => {
      const user = userEvent.setup()
      const { calls } = setup(MONTH_ROUTE)

      await user.click(screen.getByRole('button', { name: '▶' }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Tháng 12/2026' })).toBeInTheDocument()
      await waitFor(() => expect(lastSummary(calls).get('date')).toBe('2026-12-01'))
    })

    it('arrowsMoveByTheUnitOfTheCurrentView', async () => {
      const user = userEvent.setup()
      const { calls } = setup('/xem?kieu=ngay&ngay=2026-11-30')

      await user.click(screen.getByRole('button', { name: '◀' }))
      expect(await screen.findByRole('heading', { level: 1, name: 'Chủ nhật, 29/11/2026' })).toBeInTheDocument()
      await waitFor(() => expect(lastSummary(calls).get('date')).toBe('2026-11-29'))

      await user.click(screen.getByRole('button', { name: 'Năm' }))
      await user.click(screen.getByRole('button', { name: '▶' }))
      expect(await screen.findByRole('heading', { level: 1, name: 'Năm 2027' })).toBeInTheDocument()
      await expectSummary(calls, 'YEAR', '2027-01-01')
    })

    it('todayButtonReturnsToTodayKeepingTheView', async () => {
      const user = userEvent.setup()
      const { calls } = setup('/xem?kieu=nam&ngay=2020-05-17')
      const today = todayIso()

      await user.click(screen.getByRole('button', { name: 'Hôm nay' }))

      expect(await screen.findByRole('heading', { level: 1, name: `Năm ${today.slice(0, 4)}` })).toBeInTheDocument()
      await expectSummary(calls, 'YEAR', today)
    })

    it('tabsSwitchTheViewAndKeepTheDate', async () => {
      const user = userEvent.setup()
      const { calls } = setup('/xem?kieu=thang&ngay=2026-11-28')
      expect(screen.getByRole('button', { name: 'Tháng' })).toHaveAttribute('aria-pressed', 'true')

      await user.click(screen.getByRole('button', { name: 'Ngày' }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Thứ 7, 28/11/2026' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Ngày' })).toHaveAttribute('aria-pressed', 'true')
      await expectSummary(calls, 'DAY', '2026-11-28')

      await user.click(screen.getByRole('button', { name: 'Năm' }))
      expect(await screen.findByRole('heading', { level: 1, name: 'Năm 2026' })).toBeInTheDocument()
      await expectSummary(calls, 'YEAR', '2026-11-28')
    })

    it('invalidUrlValuesFallBackToTheDefaults', async () => {
      const { calls } = setup('/xem?kieu=tuan&ngay=2026-02-31&chude=abc')
      const today = todayIso()
      const [year, month] = today.split('-').map(Number)

      expect(screen.getByRole('heading', { level: 1, name: `Tháng ${month}/${year}` })).toBeInTheDocument()
      await waitFor(() => expect(summaryRequests(calls)).toHaveLength(1))
      await expectSummary(calls, 'MONTH', today)
      expect(transactionRequests(calls)).toHaveLength(0)
      expect(screen.queryByRole('button', { name: 'Bỏ lọc' })).not.toBeInTheDocument()
    })

    it('changingTheViewClearsTheCategoryFilter', async () => {
      const user = userEvent.setup()
      setup('/xem?kieu=thang&ngay=2026-11-30&chude=1')
      expect(await screen.findByRole('button', { name: 'Bỏ lọc' })).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: '◀' }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Tháng 10/2026' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Bỏ lọc' })).not.toBeInTheDocument()
    })
  })

  describe('when the day changes while the page stays open', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    // Timers are faked too, but the clock keeps ticking, so react-query still makes progress.
    function startAtEndOfNovember() {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true })
      vi.setSystemTime(new Date(2026, 10, 30, 23, 59, 0))
    }

    const pastMidnight = () =>
      act(async () => {
        await vi.advanceTimersByTimeAsync(2 * 60 * 1000)
      })

    it('movesTheDefaultDateToTheNewDay', async () => {
      startAtEndOfNovember()
      const { calls } = setup('/xem?kieu=ngay')
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Thứ 2, 30/11/2026')
      await expectSummary(calls, 'DAY', '2026-11-30')

      await pastMidnight()

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Thứ 3, 01/12/2026')
      await expectSummary(calls, 'DAY', '2026-12-01')
    })

    it('keepsAnExplicitDateParam', async () => {
      startAtEndOfNovember()
      setup('/xem?kieu=ngay&ngay=2026-11-28')
      await screen.findByRole('region', { name: 'Tổng hợp' })

      await pastMidnight()

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Thứ 7, 28/11/2026')
    })
  })

  describe('month', () => {
    it('listsDaysWithCountAndExpense', async () => {
      setup(MONTH_ROUTE)

      const day30 = await screen.findByRole('button', { name: /30\/11/ })
      expect(day30).toHaveTextContent('Thứ 2, 30/11 · 3 khoản')
      expect(day30).toHaveTextContent('-185.000đ')
      expect(screen.getByRole('button', { name: /28\/11/ })).toHaveTextContent('Thứ 7, 28/11 · 5 khoản')
    })

    it('showsTheIncomeOfADayThatHasSome', async () => {
      setup(MONTH_ROUTE, {
        summaryOf: () =>
          monthSummary({
            rows: [{ date: '2026-11-25', count: 1, expense: 0, income: 15000000, balance: 15000000, overBudget: false }],
          }),
      })

      expect(await screen.findByRole('button', { name: /25\/11/ })).toHaveTextContent('+15.000.000đ')
    })

    it('dayRowsShowTheBalanceAtTheEndOfTheDay', async () => {
      setup(MONTH_ROUTE, {
        summaryOf: () =>
          monthSummary({
            rows: [
              ...monthRows,
              { date: '2026-11-29', count: 1, expense: 100000, income: 0, balance: -50000, overBudget: false },
            ],
          }),
      })

      expect(await screen.findByRole('button', { name: /30\/11/ })).toHaveTextContent('Còn 8.580.000đ')
      const day29 = screen.getByRole('button', { name: /29\/11/ })
      expect(day29).toHaveTextContent('Còn -50.000đ')
      expect(within(day29).getByText('Còn -50.000đ')).toHaveClass('neg')
    })

    it('overBudgetDayRowIsRed', async () => {
      const user = userEvent.setup()
      const { calls } = setup(MONTH_ROUTE)

      const over = await screen.findByRole('button', { name: /28\/11/ })
      expect(over).toHaveClass('over')
      expect(screen.getByRole('button', { name: /30\/11/ })).not.toHaveClass('over')

      await user.click(over)

      expect(await screen.findByRole('heading', { level: 1, name: 'Thứ 7, 28/11/2026' })).toBeInTheDocument()
      await expectSummary(calls, 'DAY', '2026-11-28')
      expect(screen.getByRole('button', { name: 'Ngày' })).toHaveAttribute('aria-pressed', 'true')
    })

    it('doesNotLoadTransactionsWithoutAFilter', async () => {
      const { calls } = setup(MONTH_ROUTE)

      await screen.findByRole('button', { name: /28\/11/ })

      expect(transactionRequests(calls)).toHaveLength(0)
    })

    it('emptyPeriodShowsEmptyState', async () => {
      setup(MONTH_ROUTE, { summaryOf: () => summary({}) })

      expect(await screen.findByText('Chưa có khoản nào')).toBeInTheDocument()
      expect(screen.queryByText('Thu nhập')).not.toBeInTheDocument()
      expect(cell('Chi')).toHaveTextContent('0đ')
    })
  })

  describe('year', () => {
    it('listsMonthsWithTotalsAndFlagsOverBudgetMonths', async () => {
      setup('/xem?kieu=nam&ngay=2026-11-30')

      const november = await screen.findByRole('button', { name: /Tháng 11\/2026/ })
      expect(november).not.toHaveClass('over')
      expect(november).toHaveTextContent('15.000.000đ')
      expect(november).toHaveTextContent('6.420.000đ')
      // the balance carried to the end of the month, not that month's income minus expense
      expect(november).toHaveTextContent('Dư 8.330.000đ')
      const october = screen.getByRole('button', { name: /Tháng 10\/2026/ })
      expect(october).toHaveClass('over')
      expect(october).toHaveTextContent('Dư -250.000đ')
    })

    it('clickingAMonthOpensThatMonth', async () => {
      const user = userEvent.setup()
      const { calls } = setup('/xem?kieu=nam&ngay=2026-11-30')

      await user.click(await screen.findByRole('button', { name: /Tháng 10\/2026/ }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Tháng 10/2026' })).toBeInTheDocument()
      await expectSummary(calls, 'MONTH', '2026-10-01')
    })

    it('categoryBarsHaveNoLimitInTheYearView', async () => {
      setup('/xem?kieu=nam&ngay=2026-11-30', {
        summaryOf: () =>
          yearSummary({
            expenseByCategory: [category({ categoryId: 1, name: 'Ăn uống', amount: 9000000, percent: 100, monthlyLimit: 2000000, status: 'OVER' })],
          }),
      })

      const bar = await screen.findByRole('button', { name: 'Ăn uống' })
      expect(bar).not.toHaveClass('over')
      expect(bar).not.toHaveTextContent('hạn mức')
    })
  })

  describe('categories', () => {
    it('showsAmountPercentAndBarWidthOrderedAsGiven', async () => {
      setup(MONTH_ROUTE)

      const bars = await screen.findAllByRole('button', { name: /Ăn uống|Nhà cửa|Mua sắm|Đi lại|Giải trí/ })
      expect(bars.map((bar) => bar.querySelector('.cat-bar__name')?.textContent)).toEqual([
        'Ăn uống',
        'Nhà cửa',
        'Mua sắm',
        'Đi lại',
        'Giải trí',
      ])
      expect(bars[0]).toHaveTextContent('2.310.000đ · 36%')
      expect(bars[1]).toHaveTextContent('1.800.000đ · 28%')
      expect(bars[0].querySelector<HTMLElement>('.cat-bar__fill')).toHaveStyle({ width: '36%' })
      expect(bars[4].querySelector<HTMLElement>('.cat-bar__fill')).toHaveStyle({ width: '8%' })
    })

    it('monthShowsTheLimitAndStatusColourOfACategoryWithOne', async () => {
      setup(MONTH_ROUTE, {
        summaryOf: () =>
          monthSummary({
            expenseByCategory: [
              category({ categoryId: 1, name: 'Ăn uống', amount: 2310000, percent: 36, monthlyLimit: 2000000, status: 'OVER' }),
              category({ categoryId: 3, name: 'Nhà cửa', amount: 1800000, percent: 28, monthlyLimit: 2000000, status: 'WARNING' }),
              category({ categoryId: 4, name: 'Mua sắm', amount: 1150000, percent: 18, monthlyLimit: 5000000, status: 'NORMAL' }),
              category({ categoryId: 2, name: 'Đi lại', amount: 640000, percent: 10 }),
            ],
          }),
      })

      const eating = await screen.findByRole('button', { name: 'Ăn uống' })
      expect(eating).toHaveTextContent('hạn mức 2.000.000đ')
      expect(eating).toHaveClass('over')
      expect(screen.getByRole('button', { name: 'Nhà cửa' })).toHaveClass('warning')
      const shopping = screen.getByRole('button', { name: 'Mua sắm' })
      expect(shopping).toHaveTextContent('hạn mức 5.000.000đ')
      expect(shopping).not.toHaveClass('over')
      expect(shopping).not.toHaveClass('warning')
      const transport = screen.getByRole('button', { name: 'Đi lại' })
      expect(transport).not.toHaveTextContent('hạn mức')
      expect(transport).not.toHaveClass('over')
      expect(transport).not.toHaveClass('warning')
    })

    it('incomeGroupListsIncomeCategoriesBelowTheExpenses', async () => {
      setup(MONTH_ROUTE)

      const group = within(await screen.findByRole('group', { name: 'Thu nhập' }))
      expect(group.getByText('Lương')).toBeInTheDocument()
      expect(group.getByText('15.000.000đ')).toBeInTheDocument()
    })

    it('categoryClickFiltersList', async () => {
      const user = userEvent.setup()
      const { calls } = setup(MONTH_ROUTE, {
        transactions: [tx({ id: 7, amount: 45000, description: 'Phở Thìn' }), tx({ id: 8, amount: 30000, description: 'Cà phê' })],
      })

      await user.click(await screen.findByRole('button', { name: 'Ăn uống' }))

      expect(await screen.findByRole('button', { name: 'Bỏ lọc' })).toBeInTheDocument()
      const call = transactionRequests(calls).at(-1)!
      expect(call.url.pathname + call.url.search).toBe('/api/v1/transactions?from=2026-11-01&to=2026-11-30&categoryId=1')
      const list = within(await screen.findByRole('region', { name: 'Danh sách' }))
      expect(await list.findAllByRole('listitem')).toHaveLength(2)
      expect(list.getByText('-45.000đ')).toBeInTheDocument()
      // The per-day rows are replaced by the filtered transactions.
      expect(screen.queryByRole('button', { name: /28\/11/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Ăn uống' })).toHaveAttribute('aria-pressed', 'true')
    })

    it('removingTheFilterBringsBackTheRows', async () => {
      const user = userEvent.setup()
      setup('/xem?kieu=thang&ngay=2026-11-30&chude=1', { transactions: [tx()] })

      await user.click(await screen.findByRole('button', { name: 'Bỏ lọc' }))

      expect(await screen.findByRole('button', { name: /28\/11/ })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Bỏ lọc' })).not.toBeInTheDocument()
    })

    it('incomeCategoryCanFilterToo', async () => {
      const user = userEvent.setup()
      const { calls } = setup(MONTH_ROUTE)

      await user.click(await screen.findByRole('button', { name: 'Lương' }))

      expect(await screen.findByRole('button', { name: 'Bỏ lọc' })).toBeInTheDocument()
      expect(transactionRequests(calls).at(-1)!.url.searchParams.get('categoryId')).toBe('5')
    })

    it('categoryFilterKeepsASingleList', async () => {
      setup('/xem?kieu=thang&ngay=2026-11-30&chude=1', { transactions: [tx()] })

      const list = within(await screen.findByRole('region', { name: 'Danh sách' }))
      expect(await list.findAllByRole('listitem')).toHaveLength(1)
      expect(screen.queryByRole('region', { name: 'Khoản thu' })).not.toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Khoản chi' })).not.toBeInTheDocument()
    })

    it('filterWithNoMatchesShowsEmptyState', async () => {
      setup('/xem?kieu=thang&ngay=2026-11-30&chude=99', { transactions: [] })

      expect(await screen.findByText('Chưa có khoản nào')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Bỏ lọc' })).toBeInTheDocument()
    })
  })

  describe('day', () => {
    const DAY_ROUTE = '/xem?kieu=ngay&ngay=2026-11-28'

    it('listsTheTransactionsOfTheDayAndShowsTheDayBudget', async () => {
      const { calls } = setup(DAY_ROUTE, {
        transactions: [tx(), tx({ id: 43, amount: 1100000, categoryId: 4, categoryName: 'Mua sắm', categoryIcon: '🛍', description: null })],
      })

      const expense = within(await screen.findByRole('region', { name: 'Khoản chi' }))
      expect(await expense.findAllByRole('listitem')).toHaveLength(2)
      const income = within(screen.getByRole('region', { name: 'Khoản thu' }))
      expect(income.getByText('Chưa có khoản thu.')).toBeInTheDocument()
      const call = transactionRequests(calls).at(-1)!
      expect(call.url.pathname + call.url.search).toBe('/api/v1/transactions?from=2026-11-28&to=2026-11-28')
      expect(cell('Chi')).toHaveTextContent('1.150.000đ / NS 1.000.000đ')
      expect(screen.queryByRole('button', { name: 'Bỏ lọc' })).not.toBeInTheDocument()
    })

    it('daySectionsAreTopLevelHeadingsLikeTheCategoryGroups', async () => {
      setup(DAY_ROUTE, { transactions: [tx()] })

      // the list has no heading of its own, so its sections sit beside "Chi theo chủ đề", not under it
      expect(await screen.findByRole('heading', { level: 2, name: 'Khoản thu' })).toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 2, name: 'Khoản chi' })).toBeInTheDocument()
    })

    it('emptyDayShowsEmptyState', async () => {
      setup(DAY_ROUTE, { summaryOf: () => daySummary({ totalExpense: 0, balance: 0, budget: null, expenseByCategory: [] }) })

      expect(await screen.findByText('Chưa có khoản thu.')).toBeInTheDocument()
      expect(screen.getByText('Chưa có khoản chi.')).toBeInTheDocument()
    })

    it('editGoesToTheEntryPageWithTheTransaction', async () => {
      const user = userEvent.setup()
      setup(DAY_ROUTE, { transactions: [tx({ id: 42, date: '2026-11-28' })] })

      await user.click(await screen.findByRole('button', { name: 'Sửa Ăn uống' }))

      expect(await screen.findByTestId('location')).toHaveTextContent('/?ngay=2026-11-28&sua=42')
    })

    it('editFromAFilteredMonthListUsesTheTransactionDate', async () => {
      const user = userEvent.setup()
      setup('/xem?kieu=thang&ngay=2026-11-30&chude=1', { transactions: [tx({ id: 9, date: '2026-11-12' })] })

      await user.click(await screen.findByRole('button', { name: 'Sửa Ăn uống' }))

      expect(await screen.findByTestId('location')).toHaveTextContent('/?ngay=2026-11-12&sua=9')
    })

    it('deleteAsksForConfirmationThenDeletesAndShowsWarnings', async () => {
      const user = userEvent.setup()
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
      const message = 'Chi tiêu tháng này vượt ngân sách 10.000đ'
      const { calls } = setup(DAY_ROUTE, {
        transactions: [tx()],
        extra: {
          'DELETE /api/v1/transactions/42': () =>
            saved([{ kind: 'MONTHLY', limit: 6000000, spent: 6010000, overBy: 10000, message }]),
        },
      })

      await user.click(await screen.findByRole('button', { name: 'Xóa Ăn uống' }))

      expect(confirm).toHaveBeenCalledWith('Xóa khoản này?')
      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(1)
      // The lists are refreshed after the delete.
      await waitFor(() => expect(summaryRequests(calls).length).toBeGreaterThan(1))
      expect(transactionRequests(calls).length).toBeGreaterThan(1)
    })

    it('deleteDoesNothingWhenDeclined', async () => {
      const user = userEvent.setup()
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
      const { calls } = setup(DAY_ROUTE, { transactions: [tx()] })

      await user.click(await screen.findByRole('button', { name: 'Xóa Ăn uống' }))

      expect(confirm).toHaveBeenCalledWith('Xóa khoản này?')
      expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(0)
    })

    it('failedDeleteShowsTheErrorMessage', async () => {
      const user = userEvent.setup()
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      setup(DAY_ROUTE, {
        transactions: [tx()],
        extra: { 'DELETE /api/v1/transactions/42': () => jsonResponse({ message: 'Khoản không còn tồn tại', fieldErrors: {} }, 404) },
      })

      await user.click(await screen.findByRole('button', { name: 'Xóa Ăn uống' }))

      expect(await screen.findByText('Khoản không còn tồn tại')).toBeInTheDocument()
    })
  })

  describe('export', () => {
    it('exportLinkMatchesView', async () => {
      setup(MONTH_ROUTE)

      const link = screen.getByRole('link', { name: 'Xuất Excel' })
      expect(link.getAttribute('href')).toContain('period=MONTH&date=2026-11-30')
      expect(link).toHaveAttribute('href', '/api/v1/export?period=MONTH&date=2026-11-30')
      expect(link).toHaveAttribute('download')
      await screen.findByRole('region', { name: 'Tổng hợp' })
    })

    it('exportLinkFollowsTheViewAndDate', async () => {
      const user = userEvent.setup()
      setup('/xem?kieu=ngay&ngay=2026-11-28')
      expect(screen.getByRole('link', { name: 'Xuất Excel' })).toHaveAttribute('href', '/api/v1/export?period=DAY&date=2026-11-28')

      await user.click(screen.getByRole('button', { name: 'Năm' }))

      expect(screen.getByRole('link', { name: 'Xuất Excel' })).toHaveAttribute('href', '/api/v1/export?period=YEAR&date=2026-11-28')
      await screen.findByRole('region', { name: 'Tổng hợp' })
    })
  })

  describe('loading and errors', () => {
    it('showsLoadingThenTheContent', async () => {
      setup(MONTH_ROUTE)

      expect(screen.getByText('Đang tải…')).toBeInTheDocument()
      expect(await screen.findByRole('region', { name: 'Tổng hợp' })).toBeInTheDocument()
      expect(screen.queryByText('Đang tải…')).not.toBeInTheDocument()
    })

    it('summaryErrorShowsTheMessageAndKeepsTheControls', async () => {
      setup(MONTH_ROUTE, { extra: { 'GET /api/v1/summary': () => jsonResponse({ message: 'Máy chủ đang bảo trì', fieldErrors: {} }, 500) } })

      expect(await screen.findByText('Máy chủ đang bảo trì')).toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 1, name: 'Tháng 11/2026' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '◀' })).toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Tổng hợp' })).not.toBeInTheDocument()
    })

    it('transactionsErrorShowsTheMessage', async () => {
      setup('/xem?kieu=ngay&ngay=2026-11-28', {
        extra: { 'GET /api/v1/transactions': () => jsonResponse({ message: 'Không đọc được các khoản', fieldErrors: {} }, 500) },
      })

      expect(await screen.findByText('Không đọc được các khoản')).toBeInTheDocument()
    })

    it('aFailedRefreshKeepsShowingTheSummaryAlreadyLoaded', async () => {
      let fail = false
      const { queryClient } = setup(MONTH_ROUTE, {
        extra: {
          'GET /api/v1/summary': () =>
            fail ? jsonResponse({ message: 'Máy chủ đang bảo trì', fieldErrors: {} }, 500) : monthSummary(),
        },
      })
      await screen.findByRole('region', { name: 'Tổng hợp' })

      fail = true
      await refetchAndSettle(queryClient, 'summary')

      expect(queryClient.getQueryState(['summary', 'MONTH', '2026-11-30'])?.status).toBe('error')
      expect(screen.queryByText('Máy chủ đang bảo trì')).not.toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'Tổng hợp' })).toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'Danh sách' })).toBeInTheDocument()
    })

    it('aFailedRefreshKeepsShowingTheTransactionsAlreadyLoaded', async () => {
      let fail = false
      const { queryClient } = setup('/xem?kieu=ngay&ngay=2026-11-28', {
        extra: {
          'GET /api/v1/transactions': () =>
            fail ? jsonResponse({ message: 'Không đọc được các khoản', fieldErrors: {} }, 500) : [tx()],
        },
      })
      await screen.findByText(/Phở Thìn/)

      fail = true
      await refetchAndSettle(queryClient, 'transactions')

      expect(queryClient.getQueryState(['transactions', { from: '2026-11-28', to: '2026-11-28' }])?.status).toBe('error')
      expect(screen.queryByText('Không đọc được các khoản')).not.toBeInTheDocument()
      expect(screen.getByText(/Phở Thìn/)).toBeInTheDocument()
    })
  })
})
