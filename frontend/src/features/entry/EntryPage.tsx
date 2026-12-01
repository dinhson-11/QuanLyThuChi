import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ApiError } from '../../api/client'
import {
  useCategories,
  useDeleteTransaction,
  useSaveTransaction,
  useSummary,
  useTransactions,
} from '../../api/hooks'
import type { SaveResult, Transaction, TransactionRequest } from '../../api/types'
import BudgetBar from '../../components/BudgetBar'
import { useToasts } from '../../components/Toasts'
import SplitTransactionList from '../../components/SplitTransactionList'
import { formatDate, formatVnd, periodTitle } from '../../lib/format'
import { validDate, validId } from '../../lib/params'
import { useToday } from '../../lib/useToday'
import TransactionForm from './TransactionForm'

const DATE_PARAM = 'ngay'
const EDIT_PARAM = 'sua'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra'
}

export default function EntryPage() {
  const [params, setParams] = useSearchParams()
  const { showWarnings, showError } = useToasts()

  const today = useToday()
  const date = validDate(params.get(DATE_PARAM)) ?? today
  const editId = validId(params.get(EDIT_PARAM))

  const categories = useCategories()
  const dayTransactions = useTransactions({ from: date, to: date })
  const daySummary = useSummary('DAY', date)
  const monthSummary = useSummary('MONTH', date)
  const save = useSaveTransaction()
  const remove = useDeleteTransaction()

  // The edited transaction is found in the list of the day shown. Changing the form's date moves that list to
  // another day, so the transaction is remembered: it is still the one being edited, now headed for the new date.
  const items = dayTransactions.data ?? []
  const found = editId === null ? undefined : items.find((t) => t.id === editId)
  const [remembered, setRemembered] = useState<Transaction | null>(null)
  if (found && found !== remembered) {
    setRemembered(found)
  }
  const editing = editId === null ? null : (found ?? (remembered?.id === editId ? remembered : null))

  function updateParams(change: (next: URLSearchParams) => void, replace = true) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        change(next)
        return next
      },
      { replace },
    )
  }

  const leaveEditMode = () => updateParams((next) => next.delete(EDIT_PARAM))

  async function handleSubmit(body: TransactionRequest): Promise<void> {
    let result: SaveResult
    try {
      result = await save.mutateAsync({ id: editing?.id, body })
    } catch (error) {
      // Field errors are shown by the form next to their fields; anything else has no field to sit next to.
      if (!(error instanceof ApiError) || Object.keys(error.fieldErrors).length === 0) {
        showError(errorMessage(error))
      }
      throw error
    }
    showWarnings(result.warnings)
    if (editing) {
      leaveEditMode()
    }
  }

  async function handleDelete(transaction: Transaction) {
    if (remove.isPending || !window.confirm('Xóa khoản này?')) {
      return
    }
    try {
      const result = await remove.mutateAsync(transaction.id)
      showWarnings(result.warnings)
      if (transaction.id === editId) {
        leaveEditMode()
      }
    } catch (error) {
      showError(errorMessage(error))
    }
  }

  const dayBudget = daySummary.data?.budget
  const monthBudget = monthSummary.data?.budget

  // The money left at the end of the chosen day: everything before it plus that day's income minus its expenses.
  // The line is always there, so the form below never jumps while another day loads.
  const balance = daySummary.data?.balance
  let balanceValue
  if (balance !== undefined) {
    balanceValue = <strong className={balance < 0 ? 'neg' : undefined}>{formatVnd(balance)}</strong>
  } else if (daySummary.isError) {
    balanceValue = <span className="neg">Không tải được</span>
  } else {
    balanceValue = <span className="muted">…</span>
  }

  return (
    <>
      <h1>{date === today ? `Hôm nay ${formatDate(date)}` : periodTitle('DAY', date)}</h1>

      <section className="card budget-bars" aria-label="Ngân sách">
        {dayBudget && <BudgetBar label="Ngân sách ngày" {...dayBudget} />}
        {monthBudget && <BudgetBar label="Ngân sách tháng" {...monthBudget} />}
        <p className="balance-line">
          <span>Còn dư</span>
          {balanceValue}
        </p>
      </section>

      {categories.data ? (
        <TransactionForm
          categories={categories.data}
          date={date}
          onDateChange={(next) => updateParams((p) => p.set(DATE_PARAM, next))}
          editing={editing}
          onSubmit={handleSubmit}
          onCancelEdit={leaveEditMode}
        />
      ) : categories.isError ? (
        <div className="card">
          <p className="neg">Không tải được danh sách chủ đề</p>
          <button type="button" onClick={() => void categories.refetch()}>
            Thử lại
          </button>
        </div>
      ) : (
        <p className="muted">Đang tải…</p>
      )}

      <section aria-label="Các khoản trong ngày">
        <div className="day-list__head">
          <h2>{`Các khoản ngày ${formatDate(date).slice(0, 5)}`}</h2>
        </div>
        {dayTransactions.data ? (
          <SplitTransactionList
            items={items}
            onEdit={(t) =>
              updateParams((p) => {
                p.set(EDIT_PARAM, String(t.id))
              }, false)
            }
            onDelete={(t) => void handleDelete(t)}
          />
        ) : dayTransactions.isError ? (
          <p className="neg">Không tải được các khoản</p>
        ) : (
          <p className="muted">Đang tải…</p>
        )}
      </section>
    </>
  )
}
