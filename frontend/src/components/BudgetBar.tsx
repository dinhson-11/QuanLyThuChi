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
  // A month can start with nothing or less than nothing to spend (limit <= 0): that reads as a full bar, and the
  // progress range stays valid (max above min) so assistive technology never meets a negative maximum.
  const hasRoom = limit > 0
  const filled = hasRoom ? Math.min(spent, limit) : 0
  const percent = hasRoom ? (filled / limit) * 100 : 100
  const max = hasRoom ? limit : 1
  const now = hasRoom ? filled : max
  const amounts = `${formatNumber(spent)} / ${formatNumber(limit)}`
  const words = status === 'OVER' ? `${amounts}, vượt ${formatNumber(spent - limit)}` : amounts

  return (
    <div className={`budget-bar ${status.toLowerCase()}`}>
      <div className="budget-bar__head">
        <span className="budget-bar__label">{label}</span>
        <span className="budget-bar__amounts">{amounts}</span>
      </div>
      <div
        className="budget-bar__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={now}
        aria-valuetext={words}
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
