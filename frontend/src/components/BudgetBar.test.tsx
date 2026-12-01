import { render, screen } from '@testing-library/react'
import BudgetBar from './BudgetBar'

describe('BudgetBar', () => {
  it('rendersSpentOverLimit', () => {
    const { container } = render(<BudgetBar label="Ngân sách ngày" spent={185000} limit={200000} status="WARNING" />)

    expect(screen.getByText('Ngân sách ngày')).toBeInTheDocument()
    expect(screen.getByText('185.000 / 200.000')).toBeInTheDocument()
    expect(container.firstElementChild).toHaveClass('warning')
    expect(screen.queryByText(/vượt/)).not.toBeInTheDocument()
  })

  it('overShowsExcess', () => {
    const { container } = render(<BudgetBar label="Ngân sách tháng" spent={6420000} limit={6000000} status="OVER" />)

    expect(screen.getByText('6.420.000 / 6.000.000')).toBeInTheDocument()
    expect(screen.getByText('vượt 420.000')).toBeInTheDocument()
    expect(container.firstElementChild).toHaveClass('over')
  })

  it('usesTheNormalClassWhenWithinBudget', () => {
    const { container } = render(<BudgetBar label="Ngân sách ngày" spent={50000} limit={200000} status="NORMAL" />)

    expect(container.firstElementChild).toHaveClass('normal')
  })

  it('exposesTheUsageAsAProgressBarThatNeverOverflows', () => {
    render(<BudgetBar label="Ngân sách tháng" spent={6420000} limit={6000000} status="OVER" />)

    const bar = screen.getByRole('progressbar', { name: 'Ngân sách tháng' })
    expect(bar).toHaveAttribute('aria-valuemax', '6000000')
    expect(bar).toHaveAttribute('aria-valuenow', '6000000')
    expect(bar.firstElementChild).toHaveStyle({ width: '100%' })
  })

  it('negativeLimitShowsOverWithAFullBar', () => {
    // a month that starts in debt: what it may spend is below zero
    render(<BudgetBar label="Ngân sách tháng" spent={300000} limit={-500000} status="OVER" />)

    expect(screen.getByText('vượt 800.000')).toBeInTheDocument()
    expect(screen.getByRole('progressbar').firstElementChild).toHaveStyle({ width: '100%' })
  })

  it('keepsAValidProgressRangeWhenThereIsNothingToSpend', () => {
    render(<BudgetBar label="Ngân sách tháng" spent={300000} limit={-500000} status="OVER" />)

    const bar = screen.getByRole('progressbar', { name: 'Ngân sách tháng' })
    const min = Number(bar.getAttribute('aria-valuemin'))
    const max = Number(bar.getAttribute('aria-valuemax'))
    const now = Number(bar.getAttribute('aria-valuenow'))
    expect(min).toBe(0)
    expect(max).toBeGreaterThan(min)
    // a month already short of money reads as a full bar
    expect(now).toBe(max)
    expect(bar).toHaveAttribute('aria-valuetext', '300.000 / -500.000, vượt 800.000')
  })

  it('describesTheUsageInWords', () => {
    render(<BudgetBar label="Ngân sách ngày" spent={185000} limit={200000} status="WARNING" />)

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '185.000 / 200.000')
  })

  it('fillsTheBarInProportionToTheSpending', () => {
    render(<BudgetBar label="Ngân sách ngày" spent={50000} limit={200000} status="NORMAL" />)

    expect(screen.getByRole('progressbar').firstElementChild).toHaveStyle({ width: '25%' })
  })
})
