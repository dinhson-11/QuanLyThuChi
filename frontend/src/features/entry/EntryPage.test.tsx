import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { BudgetStatus, BudgetUsage, Category, SaveResult, Summary, Transaction } from '../../api/types'
import { jsonResponse, mockApi, type MockHandler } from '../../test/mockApi'
import { refetchAndSettle, renderWithProviders } from '../../test/utils'
import EntryPage from './EntryPage'

const categories: Category[] = [
  { id: 1, name: 'Ăn uống', icon: '🍜', type: 'EXPENSE', sortOrder: 1, hidden: false, monthlyLimit: null, transactionCount: 3 },
  { id: 2, name: 'Đi lại', icon: '🛵', type: 'EXPENSE', sortOrder: 2, hidden: false, monthlyLimit: null, transactionCount: 1 },
  { id: 5, name: 'Lương', icon: '💰', type: 'INCOME', sortOrder: 1, hidden: false, monthlyLimit: null, transactionCount: 0 },
]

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

function summary(period: 'DAY' | 'MONTH', budget: BudgetUsage | null, balance = 0): Summary {
  return {
    period,
    from: '2026-11-30',
    to: '2026-11-30',
    openingBalance: 0,
    totalIncome: 0,
    totalExpense: 0,
    balance,
    budget,
    expenseByCategory: [],
    incomeByCategory: [],
    rows: [],
  }
}

function usage(spent: number, limit: number, status: BudgetStatus): BudgetUsage {
  return { spent, limit, status }
}

const saved = (transaction: Transaction | null = null, warnings: SaveResult['warnings'] = []): SaveResult => ({
  transaction,
  warnings,
})

/** Registers every endpoint the page reads; `extra` adds or overrides handlers. */
function setup(
  route: string,
  {
    items = [] as Transaction[] | ((url: URL) => Transaction[]),
    day = null as BudgetUsage | null,
    month = null as BudgetUsage | null,
    balance = 0,
    extra = {} as Record<string, MockHandler>,
  } = {},
) {
  const calls = mockApi({
    'GET /api/v1/categories': () => categories,
    'GET /api/v1/transactions': (url) => (typeof items === 'function' ? items(url) : items),
    'GET /api/v1/summary': (url) => (url.searchParams.get('period') === 'DAY' ? summary('DAY', day, balance) : summary('MONTH', month)),
    ...extra,
  })
  const view = renderWithProviders(<EntryPage />, { route })
  return { calls, ...view }
}

const amountInput = () => screen.getByLabelText('Số tiền')
const posts = (calls: ReturnType<typeof setup>['calls']) => calls.filter((call) => call.method === 'POST')

async function fillAndSave(user: ReturnType<typeof userEvent.setup>, amount = '45k') {
  await user.type(await screen.findByLabelText('Số tiền'), amount)
  await user.click(await screen.findByRole('button', { name: 'Ăn uống' }))
  await user.click(screen.getByRole('button', { name: 'Lưu' }))
}

describe('EntryPage', () => {
  // Only `Date` is faked, so "today" is fixed while timers and promises keep running normally.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 30, 12, 0, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('showsWarningToastAfterSave', async () => {
    const user = userEvent.setup()
    const message = 'Đã vượt ngân sách ngày 30/11 thêm 35.000đ'
    const { calls } = setup('/?ngay=2026-11-30', {
      extra: {
        'POST /api/v1/transactions': () =>
          jsonResponse(
            saved(tx({ id: 7, date: '2026-11-30' }), [
              { kind: 'DAILY', limit: 200000, spent: 235000, overBy: 35000, message },
            ]),
            201,
          ),
      },
    })

    await fillAndSave(user)

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(posts(calls)).toHaveLength(1)
    expect(posts(calls)[0].body).toEqual({ amount: 45000, categoryId: 1, date: '2026-11-30', description: null })
    await waitFor(() => expect(amountInput()).toHaveValue(''))
    expect(amountInput()).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Ăn uống' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('refreshesTheListAndTheBarsAfterSave', async () => {
    const user = userEvent.setup()
    const { calls } = setup('/?ngay=2026-11-30', {
      extra: { 'POST /api/v1/transactions': () => jsonResponse(saved(tx({ id: 7 })), 201) },
    })
    await screen.findByRole('button', { name: 'Ăn uống' })
    const reads = () => calls.filter((call) => call.method === 'GET').length

    await fillAndSave(user)

    // categories + transactions + 2 summaries on load, then transactions + 2 summaries again.
    await waitFor(() => expect(reads()).toBe(7))
  })

  it('showsBudgetBarsForTheDayAndTheMonthOfTheChosenDate', async () => {
    const { calls } = setup('/?ngay=2026-11-30', {
      day: usage(185000, 200000, 'WARNING'),
      month: usage(6420000, 6000000, 'OVER'),
    })

    expect(await screen.findByText('185.000 / 200.000')).toBeInTheDocument()
    expect(screen.getByText('6.420.000 / 6.000.000')).toBeInTheDocument()
    expect(screen.getByText('vượt 420.000')).toBeInTheDocument()
    expect(screen.getByText('Ngân sách ngày')).toBeInTheDocument()
    expect(screen.getByText('Ngân sách tháng')).toBeInTheDocument()

    const summaryParams = calls
      .filter((call) => call.url.pathname === '/api/v1/summary')
      .map((call) => `${call.url.searchParams.get('period')} ${call.url.searchParams.get('date')}`)
      .sort()
    expect(summaryParams).toEqual(['DAY 2026-11-30', 'MONTH 2026-11-30'])
  })

  it('hidesBudgetBarsWhenNoBudget', async () => {
    const { queryClient } = setup('/?ngay=2026-11-30')

    await screen.findByRole('button', { name: 'Ăn uống' })
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByText('Ngân sách ngày')).not.toBeInTheDocument()
    expect(screen.queryByText('Ngân sách tháng')).not.toBeInTheDocument()
  })

  it('hidesOnlyTheBarWithoutABudget', async () => {
    setup('/?ngay=2026-11-30', { month: usage(1000000, 6000000, 'NORMAL') })

    expect(await screen.findByText('1.000.000 / 6.000.000')).toBeInTheDocument()
    expect(screen.getAllByRole('progressbar')).toHaveLength(1)
    expect(screen.queryByText('Ngân sách ngày')).not.toBeInTheDocument()
  })

  it('editParamOpensEditMode', async () => {
    const { calls } = setup('/?ngay=2026-11-28&sua=42', { items: [tx()] })

    expect(await screen.findByRole('button', { name: 'Lưu thay đổi' })).toBeInTheDocument()
    expect(amountInput()).toHaveValue('45000')
    expect(screen.getByLabelText('Mô tả')).toHaveValue('Phở Thìn')
    expect(screen.getByRole('button', { name: 'Ăn uống' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Ngày')).toHaveValue('2026-11-28')
    const read = calls.find((call) => call.url.pathname === '/api/v1/transactions')
    expect(read?.url.searchParams.get('from')).toBe('2026-11-28')
    expect(read?.url.searchParams.get('to')).toBe('2026-11-28')
  })

  it('staysInCreateModeWhenTheEditedIdIsNotInTheList', async () => {
    setup('/?ngay=2026-11-28&sua=99', { items: [tx()] })

    expect(await screen.findByRole('button', { name: 'Lưu' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).not.toBeInTheDocument()
    expect(amountInput()).toHaveValue('')
  })

  it('clickingEditOnAnItemSwitchesToEditMode', async () => {
    const user = userEvent.setup()
    setup('/?ngay=2026-11-28', { items: [tx()] })

    await user.click(await screen.findByRole('button', { name: /^Sửa/ }))

    expect(await screen.findByRole('button', { name: 'Lưu thay đổi' })).toBeInTheDocument()
    expect(amountInput()).toHaveValue('45000')
  })

  it('savingAnEditSendsPutAndReturnsToCreateMode', async () => {
    const user = userEvent.setup()
    const { calls } = setup('/?ngay=2026-11-28&sua=42', {
      items: [tx()],
      extra: { 'PUT /api/v1/transactions/42': () => saved(tx({ amount: 50000 })) },
    })

    await user.clear(await screen.findByLabelText('Số tiền'))
    await user.type(amountInput(), '50k')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    expect(await screen.findByRole('button', { name: 'Lưu' })).toBeInTheDocument()
    expect(amountInput()).toHaveValue('')
    expect(screen.getByLabelText('Mô tả')).toHaveValue('')
    const put = calls.find((call) => call.method === 'PUT')
    expect(put?.body).toEqual({ amount: 50000, categoryId: 1, date: '2026-11-28', description: 'Phở Thìn' })
  })

  it('cancelLeavesEditModeAndClearsTheForm', async () => {
    const user = userEvent.setup()
    setup('/?ngay=2026-11-28&sua=42', { items: [tx()] })

    await user.click(await screen.findByRole('button', { name: 'Hủy' }))

    expect(await screen.findByRole('button', { name: 'Lưu' })).toBeInTheDocument()
    expect(amountInput()).toHaveValue('')
  })

  it('changingTheDateInEditModeKeepsEditingTheSameTransaction', async () => {
    const user = userEvent.setup()
    const { calls } = setup('/?ngay=2026-11-28&sua=42', {
      items: (url) => (url.searchParams.get('from') === '2026-11-28' ? [tx()] : []),
      extra: { 'PUT /api/v1/transactions/42': () => saved(tx({ date: '2026-11-29' })) },
    })
    await screen.findByRole('button', { name: 'Lưu thay đổi' })

    fireEvent.change(screen.getByLabelText('Ngày'), { target: { value: '2026-11-29' } })

    await waitFor(() =>
      expect(
        calls.some((call) => call.url.pathname === '/api/v1/transactions' && call.url.searchParams.get('from') === '2026-11-29'),
      ).toBe(true),
    )
    expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeInTheDocument()
    expect(amountInput()).toHaveValue('45000')
    expect(screen.getByLabelText('Ngày')).toHaveValue('2026-11-29')

    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    await waitFor(() => expect(calls.some((call) => call.method === 'PUT')).toBe(true))
    expect(calls.find((call) => call.method === 'PUT')?.body).toMatchObject({ date: '2026-11-29' })
  })

  it('changingTheDateReloadsTheListAndTheBarsForThatDate', async () => {
    const { calls } = setup('/?ngay=2026-11-30')
    await screen.findByRole('button', { name: 'Ăn uống' })

    fireEvent.change(screen.getByLabelText('Ngày'), { target: { value: '2026-12-02' } })

    await waitFor(() =>
      expect(
        calls
          .filter((call) => call.url.pathname === '/api/v1/summary')
          .map((call) => `${call.url.searchParams.get('period')} ${call.url.searchParams.get('date')}`),
      ).toEqual(expect.arrayContaining(['DAY 2026-12-02', 'MONTH 2026-12-02'])),
    )
    expect(
      calls.some((call) => call.url.pathname === '/api/v1/transactions' && call.url.searchParams.get('to') === '2026-12-02'),
    ).toBe(true)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Thứ 4, 02/12/2026')
  })

  it('fallsBackToTodayWhenTheDateParamIsInvalid', async () => {
    const { calls } = setup('/?ngay=2026-02-31')

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Hôm nay 30/11/2026')
    expect(calls.find((call) => call.url.pathname === '/api/v1/transactions')?.url.searchParams.get('from')).toBe(
      '2026-11-30',
    )
  })

  it('titlesTheDayAndSummarisesItsExpenseAndIncome', async () => {
    setup('/?ngay=2026-11-27', {
      items: [
        tx({ id: 1, amount: 45000, date: '2026-11-27' }),
        tx({ id: 2, amount: 80000, categoryId: 2, categoryName: 'Đi lại', categoryIcon: '🛵', description: null, date: '2026-11-27' }),
        tx({ id: 3, amount: 1000000, type: 'INCOME', categoryId: 5, categoryName: 'Lương', categoryIcon: '💰', description: null, date: '2026-11-27' }),
      ],
    })

    const expense = within(await screen.findByRole('region', { name: 'Khoản chi' }))
    const income = within(screen.getByRole('region', { name: 'Khoản thu' }))
    expect(await expense.findByText('Tổng 125.000đ')).toBeInTheDocument()
    expect(income.getByText('Tổng 1.000.000đ')).toBeInTheDocument()
    expect(screen.getByText('Các khoản ngày 27/11')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Thứ 6, 27/11/2026')
    expect(expense.getAllByRole('listitem')).toHaveLength(2)
    expect(expense.getByText('-45.000đ')).toBeInTheDocument()
    expect(income.getAllByRole('listitem')).toHaveLength(1)
    expect(income.getByText('+1.000.000đ')).toBeInTheDocument()
  })

  it('anEmptyDayShowsBothEmptySections', async () => {
    setup('/?ngay=2026-11-27')

    expect(await screen.findByText('Chưa có khoản thu.')).toBeInTheDocument()
    expect(screen.getByText('Chưa có khoản chi.')).toBeInTheDocument()
  })

  it('showsTheBalanceAtTheEndOfTheChosenDay', async () => {
    setup('/?ngay=2026-11-30', { balance: 8580000 })

    await waitFor(() => expect(screen.getByText('Còn dư').parentElement).toHaveTextContent('8.580.000đ'))
    expect(screen.getByText('8.580.000đ')).not.toHaveClass('neg')
    // shown even when no budget is set
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('balanceLineHoldsItsPlaceWhileLoading', async () => {
    setup('/?ngay=2026-11-30', { balance: 8580000 })

    // before the day's summary arrives the line is already there, so nothing below it jumps
    expect(screen.getByText('Còn dư').parentElement).toHaveTextContent('…')
    await waitFor(() => expect(screen.getByText('Còn dư').parentElement).toHaveTextContent('8.580.000đ'))
  })

  it('balanceLineSaysWhenItCannotLoad', async () => {
    setup('/?ngay=2026-11-30', {
      extra: {
        'GET /api/v1/summary': (url) =>
          url.searchParams.get('period') === 'DAY'
            ? jsonResponse({ message: 'Lỗi máy chủ', fieldErrors: {} }, 500)
            : summary('MONTH', null),
      },
    })

    await waitFor(() => expect(screen.getByText('Còn dư').parentElement).toHaveTextContent('Không tải được'))
  })

  it('negativeBalanceIsRed', async () => {
    setup('/?ngay=2026-11-30', { balance: -200000 })

    expect(await screen.findByText('-200.000đ')).toHaveClass('neg')
  })

  it('deleteAsksForConfirmationThenDeletesAndShowsWarnings', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const message = 'Chi tiêu tháng này vượt ngân sách 10.000đ'
    const { calls } = setup('/?ngay=2026-11-28', {
      items: [tx()],
      extra: {
        'DELETE /api/v1/transactions/42': () =>
          saved(null, [{ kind: 'MONTHLY', limit: 6000000, spent: 6010000, overBy: 10000, message }]),
      },
    })

    await user.click(await screen.findByRole('button', { name: /^Xóa/ }))

    expect(confirm).toHaveBeenCalledWith('Xóa khoản này?')
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(1)
  })

  it('deleteDoesNothingWhenTheConfirmationIsDeclined', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { calls } = setup('/?ngay=2026-11-28', { items: [tx()] })

    await user.click(await screen.findByRole('button', { name: /^Xóa/ }))

    expect(confirm).toHaveBeenCalledWith('Xóa khoản này?')
    expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(0)
  })

  it('deletingTheTransactionBeingEditedLeavesEditMode', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    let deleted = false
    setup('/?ngay=2026-11-28&sua=42', {
      items: () => (deleted ? [] : [tx()]),
      extra: {
        'DELETE /api/v1/transactions/42': () => {
          deleted = true
          return saved(null)
        },
      },
    })

    await user.click(await screen.findByRole('button', { name: /^Xóa/ }))

    expect(await screen.findByRole('button', { name: 'Lưu' })).toBeInTheDocument()
    expect(amountInput()).toHaveValue('')
  })

  it('showsTheServerMessageAsAToastAndKeepsTheInputsWhenThereAreNoFieldErrors', async () => {
    const user = userEvent.setup()
    setup('/?ngay=2026-11-30', {
      extra: {
        'POST /api/v1/transactions': () => jsonResponse({ message: 'Chủ đề không còn tồn tại', fieldErrors: {} }, 409),
      },
    })

    await fillAndSave(user)

    expect(await screen.findByText('Chủ đề không còn tồn tại')).toBeInTheDocument()
    expect(amountInput()).toHaveValue('45k')
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled()
  })

  it('showsFieldErrorsNextToTheFieldAndNotAsAToast', async () => {
    const user = userEvent.setup()
    setup('/?ngay=2026-11-30', {
      extra: {
        'POST /api/v1/transactions': () =>
          jsonResponse(
            { message: 'Dữ liệu không hợp lệ', fieldErrors: { description: 'Mô tả tối đa 500 ký tự' } },
            400,
          ),
      },
    })

    await fillAndSave(user)

    expect(await screen.findByText('Mô tả tối đa 500 ký tự')).toBeInTheDocument()
    expect(screen.queryByText('Dữ liệu không hợp lệ')).not.toBeInTheDocument()
    expect(amountInput()).toHaveValue('45k')
  })

  it('showsALoadErrorForTheCategoriesAndAllowsRetry', async () => {
    const user = userEvent.setup()
    let fail = true
    mockApi({
      'GET /api/v1/categories': () =>
        fail ? jsonResponse({ message: 'Lỗi máy chủ', fieldErrors: {} }, 500) : categories,
      'GET /api/v1/transactions': () => [],
      'GET /api/v1/summary': (url) => summary(url.searchParams.get('period') === 'DAY' ? 'DAY' : 'MONTH', null),
    })
    renderWithProviders(<EntryPage />, { route: '/?ngay=2026-11-30' })

    expect(await screen.findByText('Không tải được danh sách chủ đề')).toBeInTheDocument()

    fail = false
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))

    expect(await screen.findByRole('button', { name: 'Ăn uống' })).toBeInTheDocument()
  })
})

describe('EntryPage when the day changes while the page stays open', () => {
  // Timers are faked too, but the clock keeps ticking, so react-query and user-event still make progress.
  function startAt(hour: number, minute: number) {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true })
    vi.setSystemTime(new Date(2026, 10, 30, hour, minute, 0))
  }
  afterEach(() => {
    vi.useRealTimers()
  })

  const heading = () => screen.getByRole('heading', { level: 1 })

  it('movesTheDefaultDateToTheNewDayAtMidnightAndSavesToIt', async () => {
    startAt(23, 59)
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
    const { calls } = setup('/', {
      extra: { 'POST /api/v1/transactions': () => jsonResponse(saved(tx({ id: 7, date: '2026-12-01' })), 201) },
    })
    await screen.findByRole('button', { name: 'Ăn uống' })
    expect(heading()).toHaveTextContent('Hôm nay 30/11/2026')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2 * 60 * 1000)
    })

    expect(heading()).toHaveTextContent('Hôm nay 01/12/2026')
    expect(screen.getByLabelText('Ngày')).toHaveValue('2026-12-01')
    await fillAndSave(user)
    await waitFor(() => expect(posts(calls)).toHaveLength(1))
    expect(posts(calls)[0].body).toMatchObject({ date: '2026-12-01' })
  })

  it.each(['visibilitychange', 'focus'])('catchesUpOnA_%s_EventAfterTheClockMovedOn', async (eventName) => {
    startAt(22, 0)
    setup('/')
    await screen.findByRole('button', { name: 'Ăn uống' })
    expect(heading()).toHaveTextContent('Hôm nay 30/11/2026')

    // A sleeping machine runs no timers: the clock is simply a day later when the tab is looked at again.
    vi.setSystemTime(new Date(2026, 11, 1, 7, 30, 0))
    act(() => {
      if (eventName === 'focus') {
        window.dispatchEvent(new Event('focus'))
      } else {
        document.dispatchEvent(new Event('visibilitychange'))
      }
    })

    expect(heading()).toHaveTextContent('Hôm nay 01/12/2026')
  })

  it('keepsAnExplicitDateParamWhenTheDayChanges', async () => {
    startAt(23, 59)
    setup('/?ngay=2026-11-28')
    await screen.findByRole('button', { name: 'Ăn uống' })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2 * 60 * 1000)
    })

    expect(heading()).toHaveTextContent('Thứ 7, 28/11/2026')
    expect(screen.getByLabelText('Ngày')).toHaveValue('2026-11-28')
  })
})

describe('EntryPage when a refresh of the day list fails', () => {
  it('keepsShowingTheListAlreadyLoaded', async () => {
    let fail = false
    const { queryClient } = setup('/?ngay=2026-11-28', {
      extra: {
        'GET /api/v1/transactions': () =>
          fail ? jsonResponse({ message: 'Lỗi máy chủ', fieldErrors: {} }, 500) : [tx()],
      },
    })
    await screen.findByText(/Phở Thìn/)

    fail = true
    await refetchAndSettle(queryClient, 'transactions')

    expect(queryClient.getQueryState(['transactions', { from: '2026-11-28', to: '2026-11-28' }])?.status).toBe('error')
    expect(screen.queryByText('Không tải được các khoản')).not.toBeInTheDocument()
    expect(screen.getByText(/Phở Thìn/)).toBeInTheDocument()
  })
})
