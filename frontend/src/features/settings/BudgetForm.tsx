import { useState } from 'react'
import { ApiError } from '../../api/client'
import { useUpdateBudget } from '../../api/hooks'
import type { Budget } from '../../api/types'
import AmountInput from '../../components/AmountInput'
import { useToasts } from '../../components/Toasts'
import { formatNumber } from '../../lib/format'
import { parseOptionalAmount } from '../../lib/parseAmount'

interface BudgetFormProps {
  /** The saved budget the fields start from; later refetches do not overwrite what is being typed. */
  budget: Budget
}

type Field = 'dailyLimit' | 'monthlyLimit'

/** `200000` -> `200.000`, which `parseAmount` reads back as 200000; no limit -> an empty field. */
function toText(limit: number | null): string {
  return limit === null ? '' : formatNumber(limit)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra'
}

/** Daily and monthly spending limits. An empty field means no limit; shorthand such as `200k` or `6tr` is understood. */
export default function BudgetForm({ budget }: BudgetFormProps) {
  const [texts, setTexts] = useState<Record<Field, string>>(() => ({
    dailyLimit: toText(budget.dailyLimit),
    monthlyLimit: toText(budget.monthlyLimit),
  }))
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [saved, setSaved] = useState(false)
  const update = useUpdateBudget()
  const { showError } = useToasts()

  function change(field: Field, text: string) {
    setTexts((current) => ({ ...current, [field]: text }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setSaved(false)
  }

  async function submit() {
    if (update.isPending) {
      return
    }
    const dailyLimit = parseOptionalAmount(texts.dailyLimit)
    const monthlyLimit = parseOptionalAmount(texts.monthlyLimit)
    // A field that cannot be read already shows why under itself.
    if (!dailyLimit.ok || !monthlyLimit.ok) {
      setSaved(false)
      return
    }

    setErrors({})
    setSaved(false)
    try {
      await update.mutateAsync({ dailyLimit: dailyLimit.value, monthlyLimit: monthlyLimit.value })
    } catch (error) {
      const fieldErrors = error instanceof ApiError ? error.fieldErrors : {}
      if (fieldErrors.dailyLimit || fieldErrors.monthlyLimit) {
        setErrors({ dailyLimit: fieldErrors.dailyLimit, monthlyLimit: fieldErrors.monthlyLimit })
      } else {
        showError(errorMessage(error))
      }
      return
    }
    // Show the numbers the way they were saved, e.g. `200k` becomes `200.000`.
    setTexts({ dailyLimit: toText(dailyLimit.value), monthlyLimit: toText(monthlyLimit.value) })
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
        value={texts.dailyLimit}
        error={errors.dailyLimit}
        onChange={(text) => change('dailyLimit', text)}
        onEnter={() => void submit()}
      />
      <AmountInput
        label="Ngân sách mỗi tháng"
        value={texts.monthlyLimit}
        error={errors.monthlyLimit}
        onChange={(text) => change('monthlyLimit', text)}
        onEnter={() => void submit()}
      />
      <p className="muted">Để trống nếu không đặt ngân sách.</p>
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
