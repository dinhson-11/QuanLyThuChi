import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Budget, Category } from '../../api/types'
import { jsonResponse, mockApi, type MockHandler } from '../../test/mockApi'
import { refetchAndSettle, renderWithProviders } from '../../test/utils'
import SettingsPage from './SettingsPage'

function category(overrides: Partial<Category> & Pick<Category, 'id' | 'name'>): Category {
  return {
    icon: '📦',
    type: 'EXPENSE',
    sortOrder: overrides.id,
    hidden: false,
    monthlyLimit: null,
    transactionCount: 0,
    ...overrides,
  }
}

const food = category({ id: 1, name: 'Ăn uống', icon: '🍜', monthlyLimit: 3000000, transactionCount: 3 })
const travel = category({ id: 2, name: 'Đi lại', icon: '🛵' })
const salary = category({ id: 5, name: 'Lương', icon: '💰', type: 'INCOME', transactionCount: 2 })
const bonus = category({ id: 6, name: 'Thưởng', icon: '🎉', type: 'INCOME' })

const NO_BUDGET: Budget = { dailyLimit: null }

/** Registers every endpoint the page reads; `extra` adds or overrides handlers. */
function setup({
  budget = NO_BUDGET,
  categories = [food, travel, salary, bonus],
  extra = {},
}: { budget?: Budget; categories?: Category[]; extra?: Record<string, MockHandler> } = {}) {
  const calls = mockApi({
    'GET /api/v1/budget': () => budget,
    'GET /api/v1/categories': () => categories,
    ...extra,
  })
  const view = renderWithProviders(<SettingsPage />, { route: '/cai-dat' })
  return { calls, ...view }
}

const writes = (calls: ReturnType<typeof setup>['calls']) => calls.filter((call) => call.method !== 'GET')

/** The list row of a category, found by its name. */
async function row(name: string) {
  return within(await screen.findByRole('listitem', { name }))
}

describe('SettingsPage budget', () => {
  it('budgetFormSavesParsedValues', async () => {
    const user = userEvent.setup()
    const { calls } = setup({
      extra: { 'PUT /api/v1/budget': () => ({ dailyLimit: 200000 }) },
    })

    await user.type(await screen.findByLabelText('Ngân sách mỗi ngày'), '200k')
    expect(screen.getByText('= 200.000đ')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lưu ngân sách' }))

    expect(await screen.findByText('Đã lưu ngân sách')).toBeInTheDocument()
    const puts = writes(calls)
    expect(puts).toHaveLength(1)
    expect(puts[0].method).toBe('PUT')
    expect(puts[0].body).toEqual({ dailyLimit: 200000 })
  })

  it('budgetFormShowsExisting', async () => {
    setup({ budget: { dailyLimit: 200000 } })

    expect(await screen.findByLabelText('Ngân sách mỗi ngày')).toHaveValue('200.000')
  })

  it('budgetFormHasNoMonthlyField', async () => {
    setup()

    await screen.findByLabelText('Ngân sách mỗi ngày')
    expect(screen.queryByLabelText('Ngân sách mỗi tháng')).not.toBeInTheDocument()
    expect(
      screen.getByText('Ngân sách tháng được tính tự động: số dư đầu tháng + tiền thu trong tháng.'),
    ).toBeInTheDocument()
  })

  it('explainsHowToRecordMoneyHeldBeforeUsingTheApp', async () => {
    setup()

    await screen.findByLabelText('Ngân sách mỗi ngày')
    expect(
      screen.getByText(
        'Nếu đã có sẵn tiền trước khi dùng ứng dụng, hãy nhập một khoản Thu "Số dư ban đầu" (chủ đề Khác) vào ngày đầu tiên.',
      ),
    ).toBeInTheDocument()
  })

  it('budgetFormClearsALimitWhenTheFieldIsEmptied', async () => {
    const user = userEvent.setup()
    const { calls } = setup({
      budget: { dailyLimit: 200000 },
      extra: { 'PUT /api/v1/budget': () => ({ dailyLimit: null }) },
    })

    await user.clear(await screen.findByLabelText('Ngân sách mỗi ngày'))
    await user.click(screen.getByRole('button', { name: 'Lưu ngân sách' }))

    expect(await screen.findByText('Đã lưu ngân sách')).toBeInTheDocument()
    expect(writes(calls)[0].body).toEqual({ dailyLimit: null })
  })

  it('budgetFormBlocksAnUnreadableValue', async () => {
    const user = userEvent.setup()
    const { calls } = setup()

    await user.type(await screen.findByLabelText('Ngân sách mỗi ngày'), 'abc')
    await user.click(screen.getByRole('button', { name: 'Lưu ngân sách' }))

    expect(screen.getByText('Không hiểu số tiền')).toBeInTheDocument()
    expect(screen.queryByText('Đã lưu ngân sách')).not.toBeInTheDocument()
    expect(writes(calls)).toHaveLength(0)
  })

  it('budgetFormShowsAServerFieldErrorNextToItsField', async () => {
    const user = userEvent.setup()
    setup({
      extra: {
        'PUT /api/v1/budget': () =>
          jsonResponse({ message: 'Dữ liệu không hợp lệ', fieldErrors: { dailyLimit: 'Ngân sách phải lớn hơn 0' } }, 400),
      },
    })

    await user.type(await screen.findByLabelText('Ngân sách mỗi ngày'), '1k')
    await user.click(screen.getByRole('button', { name: 'Lưu ngân sách' }))

    expect(await screen.findByText('Ngân sách phải lớn hơn 0')).toBeInTheDocument()
    expect(screen.queryByText('Đã lưu ngân sách')).not.toBeInTheDocument()
  })

  it('budgetFormShowsTheServerMessageAsAToastWhenThereAreNoFieldErrors', async () => {
    const user = userEvent.setup()
    setup({
      extra: { 'PUT /api/v1/budget': () => jsonResponse({ message: 'Lỗi máy chủ', fieldErrors: {} }, 500) },
    })

    await user.type(await screen.findByLabelText('Ngân sách mỗi ngày'), '1k')
    await user.click(screen.getByRole('button', { name: 'Lưu ngân sách' }))

    expect(await screen.findByText('Lỗi máy chủ')).toBeInTheDocument()
    expect(screen.queryByText('Đã lưu ngân sách')).not.toBeInTheDocument()
  })
})

describe('SettingsPage categories', () => {
  it('listsCategoriesInAChiAndAThuGroupWithTheirLimit', async () => {
    setup()

    expect(await screen.findByRole('heading', { name: 'Chi' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Thu' })).toBeInTheDocument()
    const eating = await row('Ăn uống')
    expect(eating.getByText('🍜')).toBeInTheDocument()
    expect(eating.getByText('Hạn mức 3.000.000đ/tháng')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect((await row('Lương')).queryByText(/Hạn mức/)).not.toBeInTheDocument()
  })

  it('deleteOnlyForUnusedCategories', async () => {
    setup()

    const used = await row('Ăn uống')
    expect(used.queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument()
    expect(used.getByRole('button', { name: 'Ẩn' })).toBeInTheDocument()
    expect(used.getByRole('button', { name: 'Sửa' })).toBeInTheDocument()

    expect((await row('Đi lại')).getByRole('button', { name: 'Xóa' })).toBeInTheDocument()
  })

  it('deleteAsksForConfirmationThenDeletes', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { calls } = setup({ extra: { 'DELETE /api/v1/categories/2': () => undefined } })

    await user.click((await row('Đi lại')).getByRole('button', { name: 'Xóa' }))

    expect(confirm).toHaveBeenCalledWith('Xóa chủ đề này?')
    await waitFor(() => expect(writes(calls).map((call) => `${call.method} ${call.url.pathname}`)).toEqual(['DELETE /api/v1/categories/2']))
  })

  it('deleteDoesNothingWhenTheConfirmationIsDeclined', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { calls } = setup()

    await user.click((await row('Đi lại')).getByRole('button', { name: 'Xóa' }))

    expect(confirm).toHaveBeenCalledWith('Xóa chủ đề này?')
    expect(writes(calls)).toHaveLength(0)
  })

  it('deleteShowsTheServerMessageAsAToastOnConflict', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    setup({
      extra: {
        'DELETE /api/v1/categories/2': () =>
          jsonResponse({ message: 'Chủ đề đã có khoản ghi, chỉ có thể ẩn', fieldErrors: {} }, 409),
      },
    })

    await user.click((await row('Đi lại')).getByRole('button', { name: 'Xóa' }))

    expect(await screen.findByText('Chủ đề đã có khoản ghi, chỉ có thể ẩn')).toBeInTheDocument()
  })

  it('hideTogglesViaPut', async () => {
    const user = userEvent.setup()
    const { calls } = setup({ extra: { 'PUT /api/v1/categories/1': () => ({ ...food, hidden: true }) } })

    await user.click((await row('Ăn uống')).getByRole('button', { name: 'Ẩn' }))

    await waitFor(() => expect(writes(calls)).toHaveLength(1))
    expect(writes(calls)[0].method).toBe('PUT')
    expect(writes(calls)[0].body).toEqual({
      name: 'Ăn uống',
      icon: '🍜',
      type: 'EXPENSE',
      monthlyLimit: 3000000,
      hidden: true,
    })
  })

  it('hiddenCategoriesAreDimmedStillListedAndCanBeShownAgain', async () => {
    const user = userEvent.setup()
    const hiddenSalary = { ...salary, hidden: true }
    const { calls } = setup({
      categories: [food, hiddenSalary],
      extra: { 'PUT /api/v1/categories/5': () => ({ ...hiddenSalary, hidden: false }) },
    })

    const item = await screen.findByRole('listitem', { name: 'Lương' })
    expect(item).toHaveClass('hidden-category')
    expect(screen.getByRole('listitem', { name: 'Ăn uống' })).not.toHaveClass('hidden-category')
    await user.click(within(item).getByRole('button', { name: 'Hiện' }))

    await waitFor(() => expect(writes(calls)).toHaveLength(1))
    expect(writes(calls)[0].body).toEqual({
      name: 'Lương',
      icon: '💰',
      type: 'INCOME',
      monthlyLimit: null,
      hidden: false,
    })
  })

  it('addExpenseCategoryWithLimit', async () => {
    const user = userEvent.setup()
    const { calls } = setup({ extra: { 'POST /api/v1/categories': () => category({ id: 9, name: 'Cà phê' }) } })

    await user.click(await screen.findByRole('button', { name: 'Thêm chủ đề' }))
    await user.type(screen.getByLabelText('Tên'), 'Cà phê')
    await user.type(screen.getByLabelText('Biểu tượng'), '☕')
    await user.type(screen.getByLabelText('Hạn mức tháng'), '500k')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(writes(calls)).toHaveLength(1))
    expect(writes(calls)[0].method).toBe('POST')
    expect(writes(calls)[0].url.pathname).toBe('/api/v1/categories')
    expect(writes(calls)[0].body).toEqual({
      name: 'Cà phê',
      icon: '☕',
      type: 'EXPENSE',
      monthlyLimit: 500000,
      hidden: false,
    })
    await waitFor(() => expect(screen.queryByLabelText('Tên')).not.toBeInTheDocument())
  })

  it('incomeFormHasNoLimitField', async () => {
    const user = userEvent.setup()
    const { calls } = setup({ extra: { 'POST /api/v1/categories': () => category({ id: 9, name: 'Thu khác', type: 'INCOME' }) } })

    await user.click(await screen.findByRole('button', { name: 'Thêm chủ đề' }))
    expect(screen.getByLabelText('Hạn mức tháng')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Hạn mức tháng'), '500k')

    await user.click(screen.getByRole('button', { name: 'Thu', pressed: false }))
    expect(screen.queryByLabelText('Hạn mức tháng')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Tên'), 'Thu khác')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    // A limit typed before switching to Thu must not leak into the request.
    await waitFor(() => expect(writes(calls)).toHaveLength(1))
    expect(writes(calls)[0].body).toEqual({
      name: 'Thu khác',
      icon: null,
      type: 'INCOME',
      monthlyLimit: null,
      hidden: false,
    })
  })

  it('showsServerFieldError', async () => {
    const user = userEvent.setup()
    setup({
      extra: {
        'POST /api/v1/categories': () =>
          jsonResponse({ message: 'Dữ liệu không hợp lệ', fieldErrors: { name: 'Tên chủ đề đã tồn tại' } }, 400),
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Thêm chủ đề' }))
    await user.type(screen.getByLabelText('Tên'), 'Ăn uống')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('Tên chủ đề đã tồn tại')).toBeInTheDocument()
    // The form stays open with what was typed.
    expect(screen.getByLabelText('Tên')).toHaveValue('Ăn uống')
  })

  it('showsTheServerMessageAsAToastWhenThereIsNoFieldError', async () => {
    const user = userEvent.setup()
    setup({
      extra: { 'POST /api/v1/categories': () => jsonResponse({ message: 'Lỗi máy chủ', fieldErrors: {} }, 500) },
    })

    await user.click(await screen.findByRole('button', { name: 'Thêm chủ đề' }))
    await user.type(screen.getByLabelText('Tên'), 'Cà phê')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('Lỗi máy chủ')).toBeInTheDocument()
    expect(screen.getByLabelText('Tên')).toHaveValue('Cà phê')
  })

  it('requiresAName', async () => {
    const user = userEvent.setup()
    const { calls } = setup()

    await user.click(await screen.findByRole('button', { name: 'Thêm chủ đề' }))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(screen.getByText('Nhập tên chủ đề')).toBeInTheDocument()
    expect(writes(calls)).toHaveLength(0)
  })

  it('blocksAnUnreadableLimit', async () => {
    const user = userEvent.setup()
    const { calls } = setup()

    await user.click(await screen.findByRole('button', { name: 'Thêm chủ đề' }))
    await user.type(screen.getByLabelText('Tên'), 'Cà phê')
    await user.type(screen.getByLabelText('Hạn mức tháng'), 'abc')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(screen.getByText('Không hiểu số tiền')).toBeInTheDocument()
    expect(writes(calls)).toHaveLength(0)
  })

  it('editPreloadsTheCategoryAndPutsEveryField', async () => {
    const user = userEvent.setup()
    const { calls } = setup({ extra: { 'PUT /api/v1/categories/2': () => travel } })

    await user.click((await row('Đi lại')).getByRole('button', { name: 'Sửa' }))
    expect(screen.getByLabelText('Tên')).toHaveValue('Đi lại')
    expect(screen.getByLabelText('Biểu tượng')).toHaveValue('🛵')
    expect(screen.getByLabelText('Hạn mức tháng')).toHaveValue('')

    await user.clear(screen.getByLabelText('Tên'))
    await user.type(screen.getByLabelText('Tên'), 'Xe cộ')
    await user.type(screen.getByLabelText('Hạn mức tháng'), '1tr')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(writes(calls)).toHaveLength(1))
    expect(writes(calls)[0].method).toBe('PUT')
    expect(writes(calls)[0].body).toEqual({
      name: 'Xe cộ',
      icon: '🛵',
      type: 'EXPENSE',
      monthlyLimit: 1000000,
      hidden: false,
    })
  })

  it('editKeepsTheHiddenFlagOfAHiddenCategory', async () => {
    const user = userEvent.setup()
    const hiddenTravel = { ...travel, hidden: true }
    const { calls } = setup({
      categories: [hiddenTravel],
      extra: { 'PUT /api/v1/categories/2': () => hiddenTravel },
    })

    await user.click((await row('Đi lại')).getByRole('button', { name: 'Sửa' }))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(writes(calls)).toHaveLength(1))
    expect(writes(calls)[0].body).toMatchObject({ hidden: true })
  })

  it('typeIsOnlyChosenForNewCategoriesOrOnesWithoutTransactions', async () => {
    const user = userEvent.setup()
    setup()

    await user.click((await row('Ăn uống')).getByRole('button', { name: 'Sửa' }))
    expect(screen.queryByRole('button', { name: 'Thu' })).not.toBeInTheDocument()
    expect(screen.getByText('Không đổi được loại vì đã có khoản ghi')).toBeInTheDocument()
    expect(screen.getByLabelText('Hạn mức tháng')).toHaveValue('3.000.000')

    await user.click(screen.getByRole('button', { name: 'Hủy' }))
    await user.click((await row('Đi lại')).getByRole('button', { name: 'Sửa' }))
    expect(screen.getByRole('button', { name: 'Thu' })).toBeInTheDocument()
    expect(screen.queryByText('Không đổi được loại vì đã có khoản ghi')).not.toBeInTheDocument()
  })

  it('cancelClosesTheFormWithoutSaving', async () => {
    const user = userEvent.setup()
    const { calls } = setup()

    await user.click(await screen.findByRole('button', { name: 'Thêm chủ đề' }))
    await user.type(screen.getByLabelText('Tên'), 'Cà phê')
    await user.click(screen.getByRole('button', { name: 'Hủy' }))

    expect(screen.queryByLabelText('Tên')).not.toBeInTheDocument()
    expect(writes(calls)).toHaveLength(0)
  })
})

describe('SettingsPage when a refresh of the categories fails', () => {
  it('keepsTheLoadedListAndAnOpenFormWithItsTypedInput', async () => {
    const user = userEvent.setup()
    let fail = false
    const { queryClient } = setup({
      extra: {
        'GET /api/v1/categories': () =>
          fail ? jsonResponse({ message: 'Lỗi máy chủ', fieldErrors: {} }, 500) : [food, travel, salary, bonus],
      },
    })
    await row('Ăn uống')
    await user.click(screen.getByRole('button', { name: 'Thêm chủ đề' }))
    await user.type(screen.getByLabelText('Tên'), 'Cà phê')

    fail = true
    await refetchAndSettle(queryClient, 'categories')

    expect(queryClient.getQueryState(['categories'])?.status).toBe('error')
    expect(screen.queryByText('Không tải được danh sách chủ đề')).not.toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByLabelText('Tên')).toHaveValue('Cà phê')
  })
})
