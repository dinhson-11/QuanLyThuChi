import type { Transaction } from '../api/types'
import { formatVnd } from '../lib/format'

interface TransactionListProps {
  items: Transaction[]
  onEdit: (transaction: Transaction) => void
  onDelete: (transaction: Transaction) => void
  /** What to say when there is nothing to list. */
  emptyText?: string
}

function signedAmount(t: Transaction): string {
  return t.type === 'INCOME' ? `+${formatVnd(t.amount)}` : `-${formatVnd(t.amount)}`
}

export default function TransactionList({
  items,
  onEdit,
  onDelete,
  emptyText = 'Chưa có khoản nào.',
}: TransactionListProps) {
  if (items.length === 0) {
    return <p className="muted">{emptyText}</p>
  }
  return (
    <ul className="tx-list">
      {items.map((t) => (
        <li key={t.id} className="tx">
          <span className="tx__icon" aria-hidden="true">
            {t.categoryIcon}
          </span>
          <span className="tx__text">
            <span className="tx__name">{t.categoryName}</span>
            {t.description && <span className="muted"> — {t.description}</span>}
          </span>
          <span className={`tx__amount ${t.type === 'INCOME' ? 'pos' : 'neg'}`}>{signedAmount(t)}</span>
          <button type="button" className="icon-btn" aria-label={`Sửa ${t.categoryName}`} onClick={() => onEdit(t)}>
            ✎
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Xóa ${t.categoryName}`}
            onClick={() => onDelete(t)}
          >
            🗑
          </button>
        </li>
      ))}
    </ul>
  )
}
