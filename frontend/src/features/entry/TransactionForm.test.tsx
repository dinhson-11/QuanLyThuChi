import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { ApiError } from '../../api/client'
import type { Category, CategoryType, Transaction } from '../../api/types'
import TransactionForm from './TransactionForm'

function category(
  id: number,
  name: string,
  icon: string,
  type: CategoryType,
  sortOrder: number,
  hidden = false,
): Category {
  return { id, name, icon, type, sortOrder, hidden, monthlyLimit: null, transactionCount: 0 }
}

const categories: Category[] = [
  category(3, 'Mua sắm', '🛒', 'EXPENSE', 3),
  category(1, 'Ăn uống', '🍜', 'EXPENSE', 1),
  category(2, 'Đi lại', '🛵', 'EXPENSE', 2),
  category(4, 'Quán cũ', '📦', 'EXPENSE', 4, true),
  category(5, 'Lương', '💰', 'INCOME', 1),
  category(6, 'Thưởng', '🎁', 'INCOME', 2),
  category(7, 'Khác', '✨', 'INCOME', 3),
]

function transaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 42,
    amount: 45000,
    categoryId: 1,
    categoryName: 'Ăn uống',
    categoryIcon: '🍜',
    type: 'EXPENSE',
    date: '2026-11-30',
    description: 'Phở Thìn',
    createdAt: '2026-11-30T05:00:00Z',
    ...overrides,
  }
}

function renderForm(props: Partial<ComponentProps<typeof TransactionForm>> = {}) {
  const onSubmit = props.onSubmit ?? vi.fn().mockResolvedValue(undefined)
  const onCancelEdit = props.onCancelEdit ?? vi.fn()
  const onDateChange = props.onDateChange ?? vi.fn()
  const result = render(
    <TransactionForm
      categories={categories}
      date="2026-11-30"
      editing={null}
      {...props}
      onSubmit={onSubmit}
      onCancelEdit={onCancelEdit}
      onDateChange={onDateChange}
    />,
  )
  return { ...result, onSubmit, onCancelEdit, onDateChange }
}

const amountInput = () => screen.getByLabelText('Số tiền')
const saveButton = () => screen.getByRole('button', { name: 'Lưu' })
const chip = (name: string) => screen.getByRole('button', { name })
const chipGroup = () => within(screen.getByRole('group', { name: 'Chủ đề' }))

describe('TransactionForm', () => {
  it('submitsParsedValues', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(amountInput(), '45k')
    await user.click(chip('Ăn uống'))
    await user.type(screen.getByLabelText('Mô tả'), '  Phở sáng ')
    await user.click(saveButton())

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith({
      amount: 45000,
      categoryId: 1,
      date: '2026-11-30',
      description: 'Phở sáng',
    })
  })

  it('blankDescriptionSendsNull', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(amountInput(), '1tr2')
    await user.click(chip('Đi lại'))
    await user.type(screen.getByLabelText('Mô tả'), '   ')
    await user.click(saveButton())

    expect(onSubmit).toHaveBeenCalledWith({ amount: 1200000, categoryId: 2, date: '2026-11-30', description: null })
  })

  it('afterSaveKeepsCategoryClearsAmountAndFocuses', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.type(amountInput(), '45k')
    await user.click(chip('Ăn uống'))
    await user.type(screen.getByLabelText('Mô tả'), 'Phở')
    await user.click(saveButton())

    await waitFor(() => expect(amountInput()).toHaveValue(''))
    expect(amountInput()).toHaveFocus()
    expect(screen.getByLabelText('Mô tả')).toHaveValue('')
    expect(chip('Ăn uống')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Ngày')).toHaveValue('2026-11-30')
  })

  it('afterSaveKeepsTheSelectedType', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByRole('button', { name: 'Thu' }))
    await user.type(amountInput(), '10tr')
    await user.click(chip('Lương'))
    await user.click(saveButton())

    await waitFor(() => expect(amountInput()).toHaveValue(''))
    expect(screen.getByRole('button', { name: 'Thu' })).toHaveAttribute('aria-pressed', 'true')
    expect(chip('Lương')).toHaveAttribute('aria-pressed', 'true')
  })

  it('requiresCategory', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(amountInput(), '45k')
    await user.click(saveButton())

    expect(screen.getByText('Chọn chủ đề')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.click(chip('Ăn uống'))
    expect(screen.queryByText('Chọn chủ đề')).not.toBeInTheDocument()
  })

  it('requiresAnAmount', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.click(chip('Ăn uống'))
    await user.click(saveButton())

    expect(screen.getByText('Nhập số tiền')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('enterInAmountSubmits', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.click(chip('Ăn uống'))
    await user.type(amountInput(), '45k{Enter}')

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith({ amount: 45000, categoryId: 1, date: '2026-11-30', description: null })
  })

  it('enterInAmountWithoutCategoryAsksForOne', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(amountInput(), '45k{Enter}')

    expect(screen.getByText('Chọn chủ đề')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('noDoubleSubmitWhileSaving', async () => {
    const user = userEvent.setup()
    let finish: () => void = () => {}
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    renderForm({ onSubmit })

    await user.type(amountInput(), '45k')
    await user.click(chip('Ăn uống'))
    await user.click(saveButton())
    await user.click(saveButton())
    await user.type(amountInput(), '{Enter}')

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(saveButton()).toBeDisabled()

    finish()
    await waitFor(() => expect(saveButton()).toBeEnabled())
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('typeToggleFiltersChipsAndHidesHidden', async () => {
    const user = userEvent.setup()
    renderForm()

    expect(screen.getByRole('button', { name: 'Chi' })).toHaveAttribute('aria-pressed', 'true')
    expect(chipGroup().getAllByRole('button')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Quán cũ' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lương' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Thu' }))

    expect(chipGroup().getAllByRole('button')).toHaveLength(3)
    expect(chip('Lương')).toBeInTheDocument()
    expect(chip('Thưởng')).toBeInTheDocument()
    expect(chip('Khác')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ăn uống' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quán cũ' })).not.toBeInTheDocument()
  })

  it('showsChipsInSortOrder', () => {
    renderForm()

    const names = chipGroup()
      .getAllByRole('button')
      .map((button) => button.textContent)
    expect(names).toEqual(['🍜Ăn uống', '🛵Đi lại', '🛒Mua sắm'])
  })

  it('switchingTypeDropsTheSelectedCategory', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(amountInput(), '45k')
    await user.click(chip('Ăn uống'))
    await user.click(screen.getByRole('button', { name: 'Thu' }))
    await user.click(saveButton())

    expect(screen.getByText('Chọn chủ đề')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('editModePrefillsAndKeepsHiddenCategory', async () => {
    const user = userEvent.setup()
    const editing = transaction({
      categoryId: 4,
      categoryName: 'Quán cũ',
      categoryIcon: '📦',
      amount: 80000,
      description: 'Xăng xe',
    })
    const { onCancelEdit } = renderForm({ editing })

    expect(chip('Quán cũ')).toHaveAttribute('aria-pressed', 'true')
    expect(amountInput()).toHaveValue('80000')
    expect(screen.getByLabelText('Mô tả')).toHaveValue('Xăng xe')
    expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hủy' }))
    expect(onCancelEdit).toHaveBeenCalledTimes(1)
  })

  it('editModeKeepsAHiddenCategoryThatIsMissingFromTheList', () => {
    const editing = transaction({ categoryId: 99, categoryName: 'Đã xóa', categoryIcon: '🗑️' })
    renderForm({ editing })

    expect(chip('Đã xóa')).toHaveAttribute('aria-pressed', 'true')
  })

  it('editModeReflectsTheTypeOfTheEditedTransaction', () => {
    const editing = transaction({ type: 'INCOME', categoryId: 5, categoryName: 'Lương', categoryIcon: '💰' })
    renderForm({ editing })

    expect(screen.getByRole('button', { name: 'Thu' })).toHaveAttribute('aria-pressed', 'true')
    expect(chip('Lương')).toHaveAttribute('aria-pressed', 'true')
  })

  it('editModeSubmitsTheChangedValues', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm({ editing: transaction() })

    await user.clear(amountInput())
    await user.type(amountInput(), '50k')
    await user.click(chip('Đi lại'))
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    expect(onSubmit).toHaveBeenCalledWith({
      amount: 50000,
      categoryId: 2,
      date: '2026-11-30',
      description: 'Phở Thìn',
    })
  })

  it('leavingEditModeReturnsToAnEmptyCreateForm', () => {
    const props = { categories, date: '2026-11-30', onDateChange: vi.fn(), onSubmit: vi.fn(), onCancelEdit: vi.fn() }
    const { rerender } = render(<TransactionForm {...props} editing={transaction()} />)
    expect(amountInput()).toHaveValue('45000')

    rerender(<TransactionForm {...props} editing={null} />)

    expect(amountInput()).toHaveValue('')
    expect(screen.getByLabelText('Mô tả')).toHaveValue('')
    expect(saveButton()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chi' })).toHaveAttribute('aria-pressed', 'true')
    expect(chipGroup().queryByRole('button', { pressed: true })).toBeNull()
  })

  it('keepsTheEditedValuesWhenOnlyTheDateChanges', async () => {
    const user = userEvent.setup()
    const props = { categories, onDateChange: vi.fn(), onSubmit: vi.fn(), onCancelEdit: vi.fn() }
    const { rerender } = render(<TransactionForm {...props} date="2026-11-30" editing={transaction()} />)
    await user.type(amountInput(), '0')

    rerender(<TransactionForm {...props} date="2026-11-29" editing={transaction()} />)

    expect(amountInput()).toHaveValue('450000')
    expect(screen.getByLabelText('Ngày')).toHaveValue('2026-11-29')
  })

  it('amountPreviewAndError', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(amountInput(), '45k')
    expect(screen.getByText('= 45.000đ')).toBeInTheDocument()

    await user.clear(amountInput())
    await user.type(amountInput(), 'abc')
    expect(screen.getByText('Không hiểu số tiền')).toBeInTheDocument()
    expect(screen.queryByText(/^= /)).not.toBeInTheDocument()
    expect(amountInput()).toBeInvalid()

    await user.click(chip('Ăn uống'))
    await user.click(saveButton())
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('reportsDateChangesToTheParent', () => {
    const { onDateChange } = renderForm()

    const dateInput = screen.getByLabelText('Ngày')
    expect(dateInput).toHaveValue('2026-11-30')
    fireEvent.change(dateInput, { target: { value: '2026-11-28' } })

    expect(onDateChange).toHaveBeenCalledWith('2026-11-28')
  })

  describe('typing a date with the keyboard', () => {
    // Chrome reports every partial year while it is typed: 2, 20, 202, 2026 arrive as 0002-…, 0020-…, 0202-…, 2026-….
    it('keepsAPartialYearAsADraftWithoutReportingItAndReportsTheCompleteDate', () => {
      const { onDateChange } = renderForm()
      const dateInput = screen.getByLabelText('Ngày')

      fireEvent.change(dateInput, { target: { value: '0002-11-28' } })
      fireEvent.change(dateInput, { target: { value: '0020-11-28' } })
      fireEvent.change(dateInput, { target: { value: '0202-11-28' } })

      expect(onDateChange).not.toHaveBeenCalled()
      expect(dateInput).toHaveValue('0202-11-28')

      fireEvent.change(dateInput, { target: { value: '2026-11-28' } })

      expect(onDateChange).toHaveBeenCalledTimes(1)
      expect(onDateChange).toHaveBeenCalledWith('2026-11-28')
      expect(dateInput).toHaveValue('2026-11-28')
    })

    it('keepsAnIncompleteDateAsADraftAndLeavesItAloneWhileTyping', () => {
      const { onDateChange } = renderForm()
      const dateInput = screen.getByLabelText('Ngày')

      fireEvent.change(dateInput, { target: { value: '' } })

      expect(onDateChange).not.toHaveBeenCalled()
      expect(dateInput).toHaveValue('')
    })

    it('restoresTheCommittedDateOnBlurWhenTheDraftCannotBeCommitted', () => {
      const { onDateChange } = renderForm()
      const dateInput = screen.getByLabelText('Ngày')

      fireEvent.change(dateInput, { target: { value: '0002-11-28' } })
      fireEvent.blur(dateInput)

      expect(onDateChange).not.toHaveBeenCalled()
      expect(dateInput).toHaveValue('2026-11-30')

      fireEvent.change(dateInput, { target: { value: '' } })
      fireEvent.blur(dateInput)

      expect(dateInput).toHaveValue('2026-11-30')
    })

    it.each(['1899-12-31', '2101-01-01'])('doesNotReportTheImplausibleYear %s', (value) => {
      const { onDateChange } = renderForm()

      fireEvent.change(screen.getByLabelText('Ngày'), { target: { value } })

      expect(onDateChange).not.toHaveBeenCalled()
    })

    it.each(['1900-01-01', '2100-12-31'])('reportsTheBoundaryDate %s', (value) => {
      const { onDateChange } = renderForm()

      fireEvent.change(screen.getByLabelText('Ngày'), { target: { value } })

      expect(onDateChange).toHaveBeenCalledWith(value)
    })

    it('showsANewDateFromTheParentOverAnOldDraft', () => {
      const props = { categories, onDateChange: vi.fn(), onSubmit: vi.fn(), onCancelEdit: vi.fn(), editing: null }
      const { rerender } = render(<TransactionForm {...props} date="2026-11-30" />)
      fireEvent.change(screen.getByLabelText('Ngày'), { target: { value: '0002-11-28' } })

      rerender(<TransactionForm {...props} date="2026-12-01" />)

      expect(screen.getByLabelText('Ngày')).toHaveValue('2026-12-01')
    })

    it('doesNotSaveWithAnUnfinishedDateButAsksForAValidOne', async () => {
      const user = userEvent.setup()
      const { onSubmit } = renderForm()
      await user.type(amountInput(), '45k')
      await user.click(chip('Ăn uống'))

      fireEvent.change(screen.getByLabelText('Ngày'), { target: { value: '0002-11-28' } })
      fireEvent.submit(screen.getByLabelText('Ngày').closest('form')!)

      expect(onSubmit).not.toHaveBeenCalled()
      expect(screen.getByText('Ngày không hợp lệ')).toBeInTheDocument()
      expect(screen.getByLabelText('Ngày')).toBeInvalid()
    })
  })

  it('showsServerFieldErrorsNextToTheirFieldsAndKeepsTheInputs', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError(400, 'Dữ liệu không hợp lệ', {
        amount: 'Số tiền tối đa 1.000.000.000.000đ',
        description: 'Mô tả tối đa 500 ký tự',
      }),
    )
    renderForm({ onSubmit })

    await user.type(amountInput(), '45k')
    await user.click(chip('Ăn uống'))
    await user.type(screen.getByLabelText('Mô tả'), 'Phở')
    await user.click(saveButton())

    expect(await screen.findByText('Số tiền tối đa 1.000.000.000.000đ')).toBeInTheDocument()
    expect(screen.getByText('Mô tả tối đa 500 ký tự')).toBeInTheDocument()
    expect(amountInput()).toHaveValue('45k')
    expect(screen.getByLabelText('Mô tả')).toHaveValue('Phở')
    expect(chip('Ăn uống')).toHaveAttribute('aria-pressed', 'true')
    expect(saveButton()).toBeEnabled()

    await user.type(amountInput(), '0')
    expect(screen.queryByText('Số tiền tối đa 1.000.000.000.000đ')).not.toBeInTheDocument()
  })

  it('showsAServerErrorForAnUnknownFieldAboveTheSaveButton', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(400, 'Dữ liệu không hợp lệ', { type: 'Loại không đúng' }))
    renderForm({ onSubmit })

    await user.type(amountInput(), '45k')
    await user.click(chip('Ăn uống'))
    await user.click(saveButton())

    expect(await screen.findByText('Loại không đúng')).toBeInTheDocument()
  })

  it('keepsTheInputsWhenSavingFailsWithoutFieldErrors', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(0, 'Không kết nối được máy chủ'))
    renderForm({ onSubmit })

    await user.type(amountInput(), '45k')
    await user.click(chip('Ăn uống'))
    await user.click(saveButton())

    await waitFor(() => expect(saveButton()).toBeEnabled())
    expect(amountInput()).toHaveValue('45k')
    expect(chip('Ăn uống')).toHaveAttribute('aria-pressed', 'true')
  })
})
