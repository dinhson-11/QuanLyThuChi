import { useBudget } from '../../api/hooks'
import BudgetForm from './BudgetForm'
import CategoryManager from './CategoryManager'

export default function SettingsPage() {
  const budget = useBudget()

  return (
    <>
      <h1>Cài đặt</h1>

      <section aria-label="Ngân sách">
        <h2>Ngân sách</h2>
        {budget.data ? (
          <BudgetForm budget={budget.data} />
        ) : budget.isError ? (
          <div className="card">
            <p className="neg">Không tải được ngân sách</p>
            <button type="button" onClick={() => void budget.refetch()}>
              Thử lại
            </button>
          </div>
        ) : (
          <p className="muted">Đang tải…</p>
        )}
      </section>

      <section aria-label="Chủ đề">
        <h2>Chủ đề</h2>
        <CategoryManager />
      </section>
    </>
  )
}
