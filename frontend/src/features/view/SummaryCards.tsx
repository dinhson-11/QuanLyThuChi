import type { Summary } from '../../api/types'
import type { Period } from '../../lib/dates'
import { formatVnd } from '../../lib/format'

interface SummaryCardsProps {
  summary: Summary
}

const OPENING_LABELS: Record<Period, string> = {
  DAY: 'Dư đầu ngày',
  MONTH: 'Dư đầu tháng',
  YEAR: 'Dư đầu năm',
}

const balanceClass = (amount: number) => (amount < 0 ? 'summary-card neg' : 'summary-card')

/**
 * The money carried in, Thu, Chi (with the budget it is measured against, when there is one) and Còn dư, the money
 * left at the end of the period.
 */
export default function SummaryCards({ summary }: SummaryCardsProps) {
  const { budget } = summary
  const expenseClass = budget?.status === 'OVER' ? 'summary-card over' : 'summary-card'

  return (
    <section className="summary-cards" aria-label="Tổng hợp">
      <div className={balanceClass(summary.openingBalance)}>
        <span className="summary-card__label">{OPENING_LABELS[summary.period]}</span>
        <span className="summary-card__value">{formatVnd(summary.openingBalance)}</span>
      </div>
      <div className="summary-card">
        <span className="summary-card__label">Thu</span>
        <span className="summary-card__value">{formatVnd(summary.totalIncome)}</span>
      </div>
      <div className={expenseClass}>
        <span className="summary-card__label">Chi</span>
        <span className="summary-card__value">{formatVnd(summary.totalExpense)}</span>
        {budget && (
          <span className="summary-card__budget">
            {` / NS ${formatVnd(budget.limit)}`}
            {budget.status !== 'NORMAL' && <span aria-hidden="true"> ⚠</span>}
          </span>
        )}
      </div>
      <div className={balanceClass(summary.balance)}>
        <span className="summary-card__label">Còn dư</span>
        <span className="summary-card__value">{formatVnd(summary.balance)}</span>
      </div>
    </section>
  )
}
