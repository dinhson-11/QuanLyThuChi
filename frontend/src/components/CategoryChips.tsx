import type { Category } from '../api/types'

interface CategoryChipsProps {
  categories: Category[]
  value: number | null
  onChange: (id: number) => void
}

/** One toggle button per category, icon and name; the chosen one has `aria-pressed="true"`. */
export default function CategoryChips({ categories, value, onChange }: CategoryChipsProps) {
  if (categories.length === 0) {
    return <p className="muted">Chưa có chủ đề nào. Thêm trong mục Cài đặt.</p>
  }
  return (
    <div className="chips" role="group" aria-label="Chủ đề">
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          className="chip"
          aria-pressed={category.id === value}
          onClick={() => onChange(category.id)}
        >
          <span aria-hidden="true">{category.icon}</span>
          <span>{category.name}</span>
        </button>
      ))}
    </div>
  )
}
