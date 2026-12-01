import type { CategoryType, Transaction } from '../api/types'
import { formatVnd } from '../lib/format'
import TransactionList from './TransactionList'

interface SplitTransactionListProps {
  items: Transaction[]
  onEdit: (transaction: Transaction) => void
  onDelete: (transaction: Transaction) => void
}

/** Thu first, then Chi; each section is a region named after its title. */
const SECTIONS: { type: CategoryType; title: string; emptyText: string; totalClass?: string }[] = [
  { type: 'INCOME', title: 'Khoản thu', emptyText: 'Chưa có khoản thu.', totalClass: 'pos' },
  { type: 'EXPENSE', title: 'Khoản chi', emptyText: 'Chưa có khoản chi.' },
]

/** The transactions split into an income and an expense section, each with its own total, in the given order. */
export default function SplitTransactionList({ items, onEdit, onDelete }: SplitTransactionListProps) {
  return (
    <>
      {SECTIONS.map(({ type, title, emptyText, totalClass }) => {
        const own = items.filter((t) => t.type === type)
        const total = own.reduce((sum, t) => sum + t.amount, 0)
        return (
          <section key={type} className="tx-group" aria-label={title}>
            <div className="tx-group__head">
              <h3>{title}</h3>
              <span className={totalClass}>{`Tổng ${formatVnd(total)}`}</span>
            </div>
            <TransactionList items={own} onEdit={onEdit} onDelete={onDelete} emptyText={emptyText} />
          </section>
        )
      })}
    </>
  )
}
