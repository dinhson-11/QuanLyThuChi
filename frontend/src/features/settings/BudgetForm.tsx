import { useState } from 'react'
import { ApiError } from '../../api/client'
import { useUpdateBudget } from '../../api/hooks'
import type { Budget } from '../../api/types'
import AmountInput from '../../components/AmountInput'
import { useToasts } from '../../components/Toasts'
import { formatNumber } from '../../lib/format'
import { parseOptionalAmount } from '../../lib/parseAmount'

interface BudgetFormProps {
  /** The saved budget the field starts from; later refetches do not overwrite what is being typed. */
  budget: Budget
}

/** `200000` -> `200.000`, which `parseAmount` reads back as 200000; no limit -> an empty field. */
function toText(limit: number | null): string {
  return limit === null ? '' : formatNumber(limit)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra'
}

/**
 * The daily spending limit. An empty field means no limit; shorthand such as `200k` is understood. There is no
 * monthly setting: a month may spend its opening balance plus its income, which the app works out itself.
 */
export default function BudgetForm({ budget }: BudgetFormProps) {
  const [text, setText] = useState(() => toText(budget.dailyLimit))
  const [error, setError] = useState<string | undefined>()
  const [saved, setSaved] = useState(false)
  const update = useUpdateBudget()
  const { showError } = useToasts()

  function change(next: string) {
    setText(next)
    setError(undefined)
    setSaved(false)
  }

  async function submit() {
    if (update.isPending) {
      return
    }
    const dailyLimit = parseOptionalAmount(text)
    // A field that cannot be read already shows why under itself.
    if (!dailyLimit.ok) {
      setSaved(false)
      return
    }

    setError(undefined)
    setSaved(false)
    try {
      await update.mutateAsync({ dailyLimit: dailyLimit.value })
    } catch (failure) {
      const fieldError = failure instanceof ApiError ? failure.fieldErrors.dailyLimit : undefined
      if (fieldError) {
        setError(fieldError)
      } else {
        showError(errorMessage(failure))
      }
      return
    }
    // Show the number the way it was saved, e.g. `200k` becomes `200.000`.
    setText(toText(dailyLimit.value))
    setSaved(true)
  }

  return (
    <form
      className="card"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <AmountInput
        label="Ngân sách mỗi ngày"
        value={text}
        error={error}
        onChange={change}
        onEnter={() => void submit()}
      />
      <p className="muted">Để trống nếu không đặt ngân sách ngày.</p>
      <p className="muted">Ngân sách tháng được tính tự động: số dư đầu tháng + tiền thu trong tháng.</p>
      <p className="muted">
        Nếu đã có sẵn tiền trước khi dùng ứng dụng, hãy nhập một khoản Thu "Số dư ban đầu" (chủ đề Khác) vào ngày đầu
        tiên.
      </p>
      <div className="budget-form__actions">
        <button type="submit" className="btn-primary" disabled={update.isPending}>
          Lưu ngân sách
        </button>
        <div className="pos" aria-live="polite">
          {saved && 'Đã lưu ngân sách'}
        </div>
      </div>
    </form>
  )
}
