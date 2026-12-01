import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Transaction } from '../api/types'
import SplitTransactionList from './SplitTransactionList'

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 1,
    amount: 45000,
    categoryId: 1,
    categoryName: 'Ăn uống',
    categoryIcon: '🍜',
    type: 'EXPENSE',
    date: '2026-11-30',
    description: null,
    createdAt: '2026-11-30T05:00:00Z',
    ...overrides,
  }
}

const food = tx()
const salary = tx({ id: 7, amount: 6000000, type: 'INCOME', categoryId: 5, categoryName: 'Lương', categoryIcon: '💰' })
const transport = tx({ id: 3, amount: 80000, categoryId: 2, categoryName: 'Đi lại', categoryIcon: '🛵' })

function setup(items: Transaction[]) {
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  render(<SplitTransactionList items={items} onEdit={onEdit} onDelete={onDelete} />)
  return { onEdit, onDelete }
}

describe('SplitTransactionList', () => {
  it('putsIncomeAndExpenseInTheirOwnSectionsWithTotals', () => {
    setup([food, salary, transport])

    const income = screen.getByRole('region', { name: 'Khoản thu' })
    const expense = screen.getByRole('region', { name: 'Khoản chi' })
    expect(within(income).getAllByRole('listitem')).toHaveLength(1)
    expect(within(income).getByText('Tổng 6.000.000đ')).toBeInTheDocument()
    expect(within(expense).getAllByRole('listitem')).toHaveLength(2)
    expect(within(expense).getByText('Tổng 125.000đ')).toBeInTheDocument()
    // Thu comes first, then Chi.
    expect(income.compareDocumentPosition(expense) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('sectionTitlesAreLevelThreeUnlessToldOtherwise', () => {
    setup([])

    expect(screen.getByRole('heading', { level: 3, name: 'Khoản thu' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Khoản chi' })).toBeInTheDocument()
  })

  it('keepsTheGivenOrderWithinASection', () => {
    setup([food, salary, transport])

    const items = within(screen.getByRole('region', { name: 'Khoản chi' })).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Ăn uống')
    expect(items[1]).toHaveTextContent('Đi lại')
  })

  it('emptySectionsSayWhatIsMissing', () => {
    setup([])

    const income = within(screen.getByRole('region', { name: 'Khoản thu' }))
    const expense = within(screen.getByRole('region', { name: 'Khoản chi' }))
    expect(income.getByText('Chưa có khoản thu.')).toBeInTheDocument()
    expect(income.getByText('Tổng 0đ')).toBeInTheDocument()
    expect(expense.getByText('Chưa có khoản chi.')).toBeInTheDocument()
    expect(expense.getByText('Tổng 0đ')).toBeInTheDocument()
  })

  it('editAndDeleteReachTheRightItem', async () => {
    const user = userEvent.setup()
    const { onEdit, onDelete } = setup([food, salary, transport])

    await user.click(screen.getByRole('button', { name: 'Sửa Lương' }))
    await user.click(screen.getByRole('button', { name: 'Xóa Đi lại' }))

    expect(onEdit).toHaveBeenCalledWith(salary)
    expect(onDelete).toHaveBeenCalledWith(transport)
  })
})
