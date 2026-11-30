import type { BudgetStatus } from '../api/types'
import { formatNumber } from '../lib/format'

interface BudgetBarProps {
  label: string
  spent: number
  limit: number
  status: BudgetStatus
}

/** The root carries the status class (`normal`, `warning` or `over`), which colours the fill and the text. */
export default function BudgetBar({ label, spent, limit, status }: BudgetBarProps) {
  const filled = limit > 0 ? Math.min(spent, limit) : 0
  const percent = limit > 0 ? (filled / limit) * 100 : 100

  return (
    <div className={`budget-bar ${status.toLowerCase()}`}>
      <div className="budget-bar__head">
        <span className="budget-bar__label">{label}</span>
        <span className="budget-bar__amounts">{`${formatNumber(spent)} / ${formatNumber(limit)}`}</span>
      </div>
      <div
        className="budget-bar__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={filled}
      >
        <div className="budget-bar__fill" style={{ width: `${percent}%` }} />
      </div>
      {status === 'OVER' && (
        <div className="budget-bar__over">
          <span aria-hidden="true">⚠ </span>
          <span>{`vượt ${formatNumber(spent - limit)}`}</span>
        </div>
      )}
    </div>
  )
}
