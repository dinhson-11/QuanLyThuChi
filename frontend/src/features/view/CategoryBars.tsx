import { useId } from 'react'
import type { CategoryAmount } from '../../api/types'
import type { Period } from '../../lib/dates'
import { formatVnd } from '../../lib/format'

interface CategoryBarsProps {
  period: Period
  expense: CategoryAmount[]
  income: CategoryAmount[]
  /** The category the list below is filtered to, if any. */
  selectedId: number | null
  onSelect: (categoryId: number) => void
}

function ExpenseBar({
  category,
  period,
  selected,
  onSelect,
}: {
  category: CategoryAmount
  period: Period
  selected: boolean
  onSelect: (categoryId: number) => void
}) {
  const nameId = useId()
  // Limits (and the colour that goes with them) only exist for a month.
  const limit = period === 'MONTH' ? category.monthlyLimit : null
  const status = limit === null ? null : (category.status ?? 'NORMAL')
  const classes = ['cat-bar', status?.toLowerCase(), selected && 'selected'].filter(Boolean).join(' ')

  return (
    <button
      type="button"
      className={classes}
      aria-pressed={selected}
      aria-labelledby={nameId}
      onClick={() => onSelect(category.categoryId)}
    >
      <span className="cat-bar__head">
        <span className="cat-bar__title">
          <span aria-hidden="true">{category.icon} </span>
          <span id={nameId} className="cat-bar__name">
            {category.name}
          </span>
        </span>
        <span className="cat-bar__amount">{`${formatVnd(category.amount)} · ${category.percent}%`}</span>
      </span>
      <span className="cat-bar__track" aria-hidden="true">
        <span className="cat-bar__fill" style={{ width: `${Math.min(Math.max(category.percent, 0), 100)}%` }} />
      </span>
      {limit !== null && (
        <span className="cat-bar__limit">
          {`hạn mức ${formatVnd(limit)}`}
          {status !== 'NORMAL' && <span aria-hidden="true"> ⚠</span>}
        </span>
      )}
    </button>
  )
}

function IncomeRow({
  category,
  selected,
  onSelect,
}: {
  category: CategoryAmount
  selected: boolean
  onSelect: (categoryId: number) => void
}) {
  const nameId = useId()
  return (
    <button
      type="button"
      className={selected ? 'cat-income selected' : 'cat-income'}
      aria-pressed={selected}
      aria-labelledby={nameId}
      onClick={() => onSelect(category.categoryId)}
    >
      <span>
        <span aria-hidden="true">{category.icon} </span>
        <span id={nameId}>{category.name}</span>
      </span>
      <span className="pos">{formatVnd(category.amount)}</span>
    </button>
  )
}

/** Expense categories as bars (month view adds limits); income categories as a small group below. */
export default function CategoryBars({ period, expense, income, selectedId, onSelect }: CategoryBarsProps) {
  const expenseTitleId = useId()
  const incomeTitleId = useId()

  return (
    <>
      {expense.length > 0 && (
        <section className="cat-group" aria-labelledby={expenseTitleId}>
          <h2 id={expenseTitleId}>Chi theo chủ đề</h2>
          <ul className="plain-list">
            {expense.map((category) => (
              <li key={category.categoryId}>
                <ExpenseBar
                  category={category}
                  period={period}
                  selected={category.categoryId === selectedId}
                  onSelect={onSelect}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {income.length > 0 && (
        <div className="cat-group" role="group" aria-labelledby={incomeTitleId}>
          <h2 id={incomeTitleId}>Thu nhập</h2>
          <ul className="plain-list">
            {income.map((category) => (
              <li key={category.categoryId}>
                <IncomeRow category={category} selected={category.categoryId === selectedId} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
