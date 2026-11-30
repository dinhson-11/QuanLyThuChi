import { useId, useState } from 'react'
import { ApiError } from '../../api/client'
import { useCategories, useDeleteCategory, useSaveCategory } from '../../api/hooks'
import type { Category, CategoryRequest, CategoryType } from '../../api/types'
import AmountInput from '../../components/AmountInput'
import { useToasts } from '../../components/Toasts'
import { formatNumber, formatVnd } from '../../lib/format'
import { parseOptionalAmount } from '../../lib/parseAmount'

const GROUPS: { type: CategoryType; title: string }[] = [
  { type: 'EXPENSE', title: 'Chi' },
  { type: 'INCOME', title: 'Thu' },
]

/** Fields of a category form that have their own place; any other server field error is listed below the form. */
const FORM_FIELDS = ['name', 'icon', 'type', 'monthlyLimit']

/** The form being shown: a new category, the one with this id, or none. */
type Editing = 'new' | number | null

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra'
}

/** `PUT` replaces the whole category, so a change to one field still sends all of them. */
function toRequest(category: Category, change: Partial<CategoryRequest> = {}): CategoryRequest {
  return {
    name: category.name,
    icon: category.icon,
    type: category.type,
    monthlyLimit: category.monthlyLimit,
    hidden: category.hidden,
    ...change,
  }
}

function without(errors: Record<string, string>, ...fields: string[]): Record<string, string> {
  const rest = { ...errors }
  for (const field of fields) {
    delete rest[field]
  }
  return rest
}

interface CategoryFormProps {
  /** The category being edited, or `null` for a new one. */
  category: Category | null
  saving: boolean
  /** A rejection keeps the form open; an `ApiError` with `fieldErrors` also shows them next to their fields. */
  onSubmit: (request: CategoryRequest) => Promise<void>
  onCancel: () => void
}

function CategoryForm({ category, saving, onSubmit, onCancel }: CategoryFormProps) {
  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState(category?.icon ?? '')
  const [type, setType] = useState<CategoryType>(category?.type ?? 'EXPENSE')
  const [limit, setLimit] = useState(category?.monthlyLimit == null ? '' : formatNumber(category.monthlyLimit))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const nameId = useId()
  const iconId = useId()
  const typeId = useId()

  // The type of a category that already has transactions cannot change.
  const canChooseType = category === null || category.transactionCount === 0

  async function submit() {
    if (saving) {
      return
    }
    const trimmedName = name.trim()
    const monthlyLimit = type === 'EXPENSE' ? parseOptionalAmount(limit) : { ok: true as const, value: null }
    if (trimmedName === '') {
      setErrors({ name: 'Nhập tên chủ đề' })
      return
    }
    // A limit that cannot be read already shows why under its field.
    if (!monthlyLimit.ok) {
      return
    }

    setErrors({})
    try {
      await onSubmit({
        name: trimmedName,
        icon: icon.trim() === '' ? null : icon.trim(),
        type,
        monthlyLimit: monthlyLimit.value,
        hidden: category?.hidden ?? false,
      })
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.fieldErrors)
      }
    }
  }

  function chooseType(next: CategoryType) {
    setType(next)
    setErrors((current) => without(current, 'type', 'monthlyLimit'))
  }

  const otherErrors = Object.entries(errors)
    .filter(([field]) => !FORM_FIELDS.includes(field))
    .map(([, message]) => message)

  return (
    <form
      className="card cat-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <div className="field">
        <label className="field__label" htmlFor={nameId}>
          Tên
        </label>
        <input
          id={nameId}
          type="text"
          maxLength={50}
          autoComplete="off"
          autoFocus
          value={name}
          aria-invalid={errors.name !== undefined}
          onChange={(event) => {
            setName(event.target.value)
            setErrors((current) => without(current, 'name'))
          }}
        />
        {errors.name && <div className="field__error">{errors.name}</div>}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={iconId}>
          Biểu tượng
        </label>
        <input
          id={iconId}
          type="text"
          maxLength={16}
          autoComplete="off"
          placeholder="📦"
          value={icon}
          aria-invalid={errors.icon !== undefined}
          onChange={(event) => {
            setIcon(event.target.value)
            setErrors((current) => without(current, 'icon'))
          }}
        />
        {errors.icon && <div className="field__error">{errors.icon}</div>}
      </div>

      <div className="field">
        <span className="field__label" id={typeId}>
          Loại
        </span>
        {canChooseType ? (
          <div className="segmented" role="group" aria-labelledby={typeId}>
            {GROUPS.map(({ type: option, title }) => (
              <button
                key={option}
                type="button"
                className="segmented__option"
                aria-pressed={type === option}
                onClick={() => chooseType(option)}
              >
                {title}
              </button>
            ))}
          </div>
        ) : (
          <>
            <div>{GROUPS.find((group) => group.type === type)?.title}</div>
            <div className="field__hint">Không đổi được loại vì đã có khoản ghi</div>
          </>
        )}
        {errors.type && <div className="field__error">{errors.type}</div>}
      </div>

      {type === 'EXPENSE' && (
        <AmountInput
          label="Hạn mức tháng"
          value={limit}
          error={errors.monthlyLimit}
          onChange={(text) => {
            setLimit(text)
            setErrors((current) => without(current, 'monthlyLimit'))
          }}
          onEnter={() => void submit()}
        />
      )}

      {otherErrors.map((message) => (
        <div key={message} className="field__error">
          {message}
        </div>
      ))}

      <div className="cat-form__actions">
        <button type="submit" className="btn-primary" disabled={saving}>
          Lưu
        </button>
        <button type="button" onClick={onCancel}>
          Hủy
        </button>
      </div>
    </form>
  )
}

interface CategoryRowProps {
  category: Category
  busy: boolean
  onEdit: () => void
  onToggleHidden: () => void
  onDelete: () => void
}

function CategoryRow({ category, busy, onEdit, onToggleHidden, onDelete }: CategoryRowProps) {
  const nameId = useId()
  return (
    <li className={category.hidden ? 'cat-row hidden-category' : 'cat-row'} aria-labelledby={nameId}>
      <span className="cat-row__icon" aria-hidden="true">
        {category.icon}
      </span>
      <div className="cat-row__text">
        <span className="cat-row__name" id={nameId}>
          {category.name}
        </span>
        {category.type === 'EXPENSE' && category.monthlyLimit !== null && (
          <span className="cat-row__note">{`Hạn mức ${formatVnd(category.monthlyLimit)}/tháng`}</span>
        )}
        {category.hidden && <span className="cat-row__note">Đã ẩn</span>}
      </div>
      <div className="cat-row__actions">
        <button type="button" onClick={onEdit}>
          Sửa
        </button>
        <button type="button" disabled={busy} onClick={onToggleHidden}>
          {category.hidden ? 'Hiện' : 'Ẩn'}
        </button>
        {/* A category with transactions can only be hidden: deleting it would lose them. */}
        {category.transactionCount === 0 && (
          <button type="button" className="btn-danger" disabled={busy} onClick={onDelete}>
            Xóa
          </button>
        )}
      </div>
    </li>
  )
}

/** The expense and income categories: add, edit, hide or show again, and delete the ones no transaction uses. */
export default function CategoryManager() {
  const categories = useCategories()
  const save = useSaveCategory()
  const remove = useDeleteCategory()
  const { showError } = useToasts()
  const [editing, setEditing] = useState<Editing>(null)
  const busy = save.isPending || remove.isPending

  // The error card is for a list that never loaded. A failed refresh keeps the list (and an open form) on screen.
  if (!categories.data) {
    if (categories.isError) {
      return (
        <div className="card">
          <p className="neg">Không tải được danh sách chủ đề</p>
          <button type="button" onClick={() => void categories.refetch()}>
            Thử lại
          </button>
        </div>
      )
    }
    return <p className="muted">Đang tải…</p>
  }
  const all = categories.data

  async function handleSubmit(id: number | undefined, body: CategoryRequest): Promise<void> {
    try {
      await save.mutateAsync({ id, body })
    } catch (error) {
      // Field errors are shown by the form next to their fields; anything else has no field to sit next to.
      if (!(error instanceof ApiError) || Object.keys(error.fieldErrors).length === 0) {
        showError(errorMessage(error))
      }
      throw error
    }
    setEditing(null)
  }

  async function toggleHidden(category: Category) {
    if (busy) {
      return
    }
    try {
      await save.mutateAsync({ id: category.id, body: toRequest(category, { hidden: !category.hidden }) })
    } catch (error) {
      showError(errorMessage(error))
    }
  }

  async function handleDelete(category: Category) {
    if (busy || !window.confirm('Xóa chủ đề này?')) {
      return
    }
    try {
      await remove.mutateAsync(category.id)
    } catch (error) {
      showError(errorMessage(error))
    }
  }

  return (
    <>
      {editing === 'new' ? (
        <CategoryForm
          key="new"
          category={null}
          saving={save.isPending}
          onSubmit={(body) => handleSubmit(undefined, body)}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <button type="button" className="btn-primary cat-add" onClick={() => setEditing('new')}>
          Thêm chủ đề
        </button>
      )}

      {GROUPS.map(({ type, title }) => {
        const items = all.filter((category) => category.type === type).sort((a, b) => a.sortOrder - b.sortOrder)
        return (
          <section key={type} className="cat-group">
            <h3>{title}</h3>
            {items.length === 0 ? (
              <p className="muted">Chưa có chủ đề nào</p>
            ) : (
              <ul className="plain-list">
                {items.map((category) =>
                  editing === category.id ? (
                    <li key={category.id}>
                      <CategoryForm
                        category={category}
                        saving={save.isPending}
                        onSubmit={(body) => handleSubmit(category.id, body)}
                        onCancel={() => setEditing(null)}
                      />
                    </li>
                  ) : (
                    <CategoryRow
                      key={category.id}
                      category={category}
                      busy={busy}
                      onEdit={() => setEditing(category.id)}
                      onToggleHidden={() => void toggleHidden(category)}
                      onDelete={() => void handleDelete(category)}
                    />
                  ),
                )}
              </ul>
            )}
          </section>
        )
      })}
    </>
  )
}
