import { useId, useRef, useState } from 'react'
import { ApiError } from '../../api/client'
import type { Category, CategoryType, Transaction, TransactionRequest } from '../../api/types'
import AmountInput from '../../components/AmountInput'
import CategoryChips from '../../components/CategoryChips'
import { plausibleDate } from '../../lib/params'
import { parseAmount } from '../../lib/parseAmount'

interface TransactionFormProps {
  /** Every category, hidden ones included: the form shows the visible ones of the chosen type. */
  categories: Category[]
  date: string
  onDateChange: (date: string) => void
  /** The transaction being edited, or `null` to create a new one. */
  editing: Transaction | null
  /** A rejection keeps the inputs; an `ApiError` with `fieldErrors` also shows them next to their fields. */
  onSubmit: (request: TransactionRequest) => Promise<void>
  onCancelEdit: () => void
}

interface Values {
  type: CategoryType
  amount: string
  categoryId: number | null
  description: string
}

const FIELDS = ['amount', 'categoryId', 'date', 'description'] as const

const TYPE_OPTIONS: { type: CategoryType; label: string }[] = [
  { type: 'EXPENSE', label: 'Chi' },
  { type: 'INCOME', label: 'Thu' },
]

function valuesFor(editing: Transaction | null): Values {
  if (!editing) {
    return { type: 'EXPENSE', amount: '', categoryId: null, description: '' }
  }
  return {
    type: editing.type,
    amount: String(editing.amount),
    categoryId: editing.categoryId,
    description: editing.description ?? '',
  }
}

function without(errors: Record<string, string>, field: string): Record<string, string> {
  const rest = { ...errors }
  delete rest[field]
  return rest
}

/** The category of an edited transaction, for when it is hidden or gone from the list. */
function categoryOf(editing: Transaction): Category {
  return {
    id: editing.categoryId,
    name: editing.categoryName,
    icon: editing.categoryIcon,
    type: editing.type,
    sortOrder: 0,
    hidden: true,
    monthlyLimit: null,
    transactionCount: 0,
  }
}

function visibleChips(categories: Category[], type: CategoryType, editing: Transaction | null): Category[] {
  const chips = categories.filter((category) => category.type === type && !category.hidden)
  // An old transaction may sit in a category that has since been hidden; editing it must not lose that choice.
  if (editing && editing.type === type && !chips.some((category) => category.id === editing.categoryId)) {
    chips.push(categories.find((category) => category.id === editing.categoryId) ?? categoryOf(editing))
  }
  return chips.sort((a, b) => a.sortOrder - b.sortOrder)
}

export default function TransactionForm({
  categories,
  date,
  onDateChange,
  editing,
  onSubmit,
  onCancelEdit,
}: TransactionFormProps) {
  const [values, setValues] = useState(() => valuesFor(editing))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  // A date field being typed into reports half-typed values (a year of 0002, 0020, ...). Those stay here, as a draft;
  // only a real date with a plausible year goes to the parent. A new `date` from the parent replaces the draft.
  const [dateDraft, setDateDraft] = useState<string | null>(null)
  const [seenDate, setSeenDate] = useState(date)
  if (seenDate !== date) {
    setSeenDate(date)
    setDateDraft(null)
  }
  // `saving` only changes on the next render; the ref closes the gap in which a second click or Enter gets through.
  const savingRef = useRef(false)
  const amountRef = useRef<HTMLInputElement>(null)
  const dateId = useId()

  // Entering, switching or leaving edit mode starts from that transaction's values (or an empty form).
  const editingId = editing?.id ?? null
  const [seenEditingId, setSeenEditingId] = useState(editingId)
  if (seenEditingId !== editingId) {
    setSeenEditingId(editingId)
    setValues(valuesFor(editing))
    setErrors({})
  }

  const chips = visibleChips(categories, values.type, editing)

  function change(patch: Partial<Values>, field: (typeof FIELDS)[number]) {
    setValues((current) => ({ ...current, ...patch }))
    setErrors((current) => without(current, field))
  }

  function chooseType(type: CategoryType) {
    if (type !== values.type) {
      change({ type, categoryId: null }, 'categoryId')
    }
  }

  async function submit() {
    if (savingRef.current) {
      return
    }
    if (dateDraft !== null && plausibleDate(dateDraft) === null) {
      setErrors({ date: 'Ngày không hợp lệ' })
      return
    }
    const amount = parseAmount(values.amount)
    const category = chips.find((chip) => chip.id === values.categoryId)
    if (!amount.ok || !category) {
      setErrors({
        ...(!amount.ok && { amount: amount.error }),
        ...(!category && { categoryId: 'Chọn chủ đề' }),
      })
      if (!amount.ok) {
        amountRef.current?.focus()
      }
      return
    }

    savingRef.current = true
    setSaving(true)
    setErrors({})
    try {
      await onSubmit({
        amount: amount.value,
        categoryId: category.id,
        date,
        description: values.description.trim() === '' ? null : values.description.trim(),
      })
      if (!editing) {
        setValues((current) => ({ ...current, amount: '', description: '' }))
        amountRef.current?.focus()
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.fieldErrors)
      }
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const otherErrors = Object.entries(errors)
    .filter(([field]) => !(FIELDS as readonly string[]).includes(field))
    .map(([, message]) => message)

  return (
    <form
      className="card entry-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <div className="segmented" role="group" aria-label="Loại khoản">
        {TYPE_OPTIONS.map(({ type, label }) => (
          <button
            key={type}
            type="button"
            className="segmented__option"
            aria-pressed={values.type === type}
            onClick={() => chooseType(type)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="entry-row">
        <AmountInput
          ref={amountRef}
          label="Số tiền"
          value={values.amount}
          error={errors.amount}
          onChange={(amount) => change({ amount }, 'amount')}
          onEnter={() => void submit()}
        />
        <div className="field">
          <label className="field__label" htmlFor={dateId}>
            Ngày
          </label>
          <input
            id={dateId}
            type="date"
            value={dateDraft ?? date}
            aria-invalid={errors.date !== undefined}
            onChange={(event) => {
              const typed = event.target.value
              setDateDraft(typed)
              setErrors((current) => without(current, 'date'))
              if (plausibleDate(typed) !== null) {
                onDateChange(typed)
              }
            }}
            onBlur={() => {
              // Left half-typed: go back to the date that is in effect rather than keep showing one that is not.
              if (dateDraft !== null && plausibleDate(dateDraft) === null) {
                setDateDraft(null)
              }
            }}
          />
          {errors.date && <div className="field__error">{errors.date}</div>}
        </div>
      </div>

      <div className="field">
        <CategoryChips
          categories={chips}
          value={values.categoryId}
          onChange={(categoryId) => change({ categoryId }, 'categoryId')}
        />
        {errors.categoryId && <div className="field__error">{errors.categoryId}</div>}
      </div>

      <div className="field">
        <input
          type="text"
          aria-label="Mô tả"
          placeholder="Mô tả chi tiết (không bắt buộc)"
          maxLength={500}
          autoComplete="off"
          value={values.description}
          aria-invalid={errors.description !== undefined}
          onChange={(event) => change({ description: event.target.value }, 'description')}
        />
        {errors.description && <div className="field__error">{errors.description}</div>}
      </div>

      {otherErrors.map((message) => (
        <div key={message} className="field__error">
          {message}
        </div>
      ))}

      <div className="entry-form__actions">
        <button type="submit" className="btn-primary entry-form__save" disabled={saving}>
          {editing ? 'Lưu thay đổi' : 'Lưu'}
        </button>
        {editing && (
          <button type="button" onClick={onCancelEdit}>
            Hủy
          </button>
        )}
      </div>
    </form>
  )
}
