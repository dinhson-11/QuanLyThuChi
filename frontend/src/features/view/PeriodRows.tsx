import { useNavigate } from 'react-router'
import { useDeleteTransaction, useTransactions } from '../../api/hooks'
import type { PeriodRow, Transaction } from '../../api/types'
import { useToasts } from '../../components/Toasts'
import SplitTransactionList from '../../components/SplitTransactionList'
import TransactionList from '../../components/TransactionList'
import { parseIso, rangeOf, type Period } from '../../lib/dates'
import { formatDate, formatVnd, weekdayLabel } from '../../lib/format'

const EMPTY = 'Chưa có khoản nào'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra'
}

interface PeriodRowsProps {
  period: Period
  /** The date being viewed; its day, month or year (per `period`) is the range listed. */
  date: string
  /** The month view's days or the year view's months, as the summary gave them. */
  rows: PeriodRow[]
  /** The category the list is filtered to, if any. */
  categoryId: number | null
  /** What to call that category next to the "Bỏ lọc" button; `null` when the summary has no such category. */
  categoryLabel: string | null
  /** Opens one of the rows: a day from the month view, a month from the year view. */
  onOpen: (period: Period, date: string) => void
  onClearFilter: () => void
}

/** The transactions themselves: a whole day, or any range narrowed to one category. */
function Transactions({
  period,
  date,
  categoryId,
  categoryLabel,
  onClearFilter,
}: Pick<PeriodRowsProps, 'period' | 'date' | 'categoryId' | 'categoryLabel' | 'onClearFilter'>) {
  const navigate = useNavigate()
  const { showWarnings, showError } = useToasts()
  const transactions = useTransactions({ ...rangeOf(period, date), categoryId: categoryId ?? undefined })
  const remove = useDeleteTransaction()

  async function handleDelete(transaction: Transaction) {
    if (remove.isPending || !window.confirm('Xóa khoản này?')) {
      return
    }
    try {
      showWarnings((await remove.mutateAsync(transaction.id)).warnings)
    } catch (error) {
      showError(errorMessage(error))
    }
  }

  let body
  // Loaded data wins over a failed refresh: the error shows only when there is nothing else to show.
  if (transactions.data) {
    const onEdit = (t: Transaction) => void navigate(`/?ngay=${t.date}&sua=${t.id}`)
    const onDelete = (t: Transaction) => void handleDelete(t)
    // Unfiltered, the day is split into income and expense; a category filter leaves only one of them.
    if (categoryId === null) {
      body = (
        <SplitTransactionList items={transactions.data} onEdit={onEdit} onDelete={onDelete} headingLevel={2} />
      )
    } else if (transactions.data.length === 0) {
      body = <p className="muted">{EMPTY}</p>
    } else {
      body = <TransactionList items={transactions.data} onEdit={onEdit} onDelete={onDelete} />
    }
  } else if (transactions.isError) {
    body = <p className="neg">{transactions.error.message}</p>
  } else {
    body = <p className="muted">Đang tải…</p>
  }

  return (
    <>
      {categoryId !== null && (
        <div className="filter-bar">
          <span className="filter-bar__label">
            {categoryLabel ? `Chủ đề: ${categoryLabel}` : 'Đang lọc theo chủ đề'}
          </span>
          <button type="button" onClick={onClearFilter}>
            Bỏ lọc
          </button>
        </div>
      )}
      {body}
    </>
  )
}

interface RowProps {
  row: PeriodRow
  onOpen: PeriodRowsProps['onOpen']
}

/** The money left at the end of a row's day or month; red below zero. */
function Balance({ label, amount }: { label: string; amount: number }) {
  return <span className={amount < 0 ? 'neg' : 'muted'}>{`${label} ${formatVnd(amount)}`}</span>
}

/** Month view: `Thứ 7, 28/11 · 5 khoản`, what that day brought in and cost, and what was left at its end. */
function DayRow({ row, onOpen }: RowProps) {
  return (
    <button
      type="button"
      className={row.overBudget ? 'period-row over' : 'period-row'}
      onClick={() => onOpen('DAY', row.date)}
    >
      <span>{`${weekdayLabel(row.date)}, ${formatDate(row.date).slice(0, 5)} · ${row.count} khoản`}</span>
      <span className="period-row__amounts">
        {row.income > 0 && <span className="pos">{`+${formatVnd(row.income)}`}</span>}
        {row.expense > 0 && <span>{`-${formatVnd(row.expense)}`}</span>}
        <Balance label="Còn" amount={row.balance} />
      </span>
    </button>
  )
}

/** Year view: `Tháng 11/2026`, that month's income and expense, and what was left at its end. */
function MonthRow({ row, onOpen }: RowProps) {
  const { year, month } = parseIso(row.date)
  return (
    <button
      type="button"
      className={row.overBudget ? 'period-row over' : 'period-row'}
      onClick={() => onOpen('MONTH', row.date)}
    >
      <span>{`Tháng ${month}/${year}`}</span>
      <span className="period-row__amounts">
        <span className="pos">{`Thu ${formatVnd(row.income)}`}</span>
        <span>{`Chi ${formatVnd(row.expense)}`}</span>
        <Balance label="Dư" amount={row.balance} />
      </span>
    </button>
  )
}

/**
 * The list area under the totals. Day view, or any view filtered to a category: the transactions. Month view: one
 * row per day with activity. Year view: one row per month.
 */
export default function PeriodRows({ period, date, rows, categoryId, categoryLabel, onOpen, onClearFilter }: PeriodRowsProps) {
  if (period === 'DAY' || categoryId !== null) {
    return (
      <Transactions
        period={period}
        date={date}
        categoryId={categoryId}
        categoryLabel={categoryLabel}
        onClearFilter={onClearFilter}
      />
    )
  }
  if (rows.length === 0) {
    return <p className="muted">{EMPTY}</p>
  }
  const Row = period === 'MONTH' ? DayRow : MonthRow
  return (
    <ul className="plain-list">
      {rows.map((row) => (
        <li key={row.date}>
          <Row row={row} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  )
}
