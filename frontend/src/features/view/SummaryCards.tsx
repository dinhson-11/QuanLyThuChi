import type { Summary } from '../../api/types'
import { formatVnd } from '../../lib/format'

interface SummaryCardsProps {
  summary: Summary
}

/** Thu, Chi (with the budget it is measured against, when there is one) and Còn dư. */
export default function SummaryCards({ summary }: SummaryCardsProps) {
  const { budget } = summary
  const expenseClass = budget?.status === 'OVER' ? 'summary-card over' : 'summary-card'

  return (
    <section className="summary-cards" aria-label="Tổng hợp">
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
      <div className={summary.balance < 0 ? 'summary-card neg' : 'summary-card'}>
        <span className="summary-card__label">Còn dư</span>
        <span className="summary-card__value">{formatVnd(summary.balance)}</span>
      </div>
    </section>
  )
}
