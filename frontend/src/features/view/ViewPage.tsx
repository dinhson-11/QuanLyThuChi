import { useSearchParams } from 'react-router'
import { useSummary } from '../../api/hooks'
import { shiftDate, type Period } from '../../lib/dates'
import { periodTitle } from '../../lib/format'
import { validDate, validId } from '../../lib/params'
import { useToday } from '../../lib/useToday'
import CategoryBars from './CategoryBars'
import PeriodRows from './PeriodRows'
import SummaryCards from './SummaryCards'

const VIEW_PARAM = 'kieu'
const DATE_PARAM = 'ngay'
const CATEGORY_PARAM = 'chude'

/** The three views: the label on the tab, the `kieu` value in the URL, the period the backend knows. */
const VIEWS: { label: string; kieu: string; period: Period }[] = [
  { label: 'Ngày', kieu: 'ngay', period: 'DAY' },
  { label: 'Tháng', kieu: 'thang', period: 'MONTH' },
  { label: 'Năm', kieu: 'nam', period: 'YEAR' },
]

const DEFAULT_PERIOD: Period = 'MONTH'

function periodOf(kieu: string | null): Period {
  return VIEWS.find((view) => view.kieu === kieu)?.period ?? DEFAULT_PERIOD
}

function kieuOf(period: Period): string {
  return VIEWS.find((view) => view.period === period)!.kieu
}

/** The view, the date and the category filter all live in the URL, so a reload or a shared link keeps the screen. */
export default function ViewPage() {
  const [params, setParams] = useSearchParams()

  const period = periodOf(params.get(VIEW_PARAM))
  const today = useToday()
  const date = validDate(params.get(DATE_PARAM)) ?? today
  const categoryId = validId(params.get(CATEGORY_PARAM))

  const summary = useSummary(period, date)

  /** Looks at another view and/or date. That is a different list, so the category filter is dropped. */
  function show(nextPeriod: Period, nextDate: string) {
    setParams({ [VIEW_PARAM]: kieuOf(nextPeriod), [DATE_PARAM]: nextDate })
  }

  function filterBy(id: number | null) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (id === null) {
        next.delete(CATEGORY_PARAM)
      } else {
        next.set(CATEGORY_PARAM, String(id))
      }
      return next
    })
  }

  // Loaded data wins over a failed refresh: the error shows only when there is nothing else to show.
  let content
  if (summary.data) {
    const { expenseByCategory, incomeByCategory, rows } = summary.data
    const selected = [...expenseByCategory, ...incomeByCategory].find((c) => c.categoryId === categoryId)
    content = (
      <>
        <SummaryCards summary={summary.data} />
        <CategoryBars
          period={period}
          expense={expenseByCategory}
          income={incomeByCategory}
          selectedId={categoryId}
          onSelect={filterBy}
        />
        <section aria-label="Danh sách">
          <PeriodRows
            period={period}
            date={date}
            rows={rows}
            categoryId={categoryId}
            categoryLabel={selected ? `${selected.icon} ${selected.name}` : null}
            onOpen={show}
            onClearFilter={() => filterBy(null)}
          />
        </section>
      </>
    )
  } else if (summary.isError) {
    content = <p className="neg">{summary.error.message}</p>
  } else {
    content = <p className="muted">Đang tải…</p>
  }

  return (
    <>
      <div className="segmented" role="group" aria-label="Kiểu xem">
        {VIEWS.map((view) => (
          <button
            key={view.kieu}
            type="button"
            className="segmented__option"
            aria-pressed={view.period === period}
            onClick={() => show(view.period, date)}
          >
            {view.label}
          </button>
        ))}
      </div>

      <div className="view-nav">
        <button
          type="button"
          className="view-nav__step"
          title="Kỳ trước"
          onClick={() => show(period, shiftDate(period, date, -1))}
        >
          ◀
        </button>
        <h1 className="view-nav__title">{periodTitle(period, date)}</h1>
        <button
          type="button"
          className="view-nav__step"
          title="Kỳ sau"
          onClick={() => show(period, shiftDate(period, date, 1))}
        >
          ▶
        </button>
      </div>

      <div className="view-actions">
        <button type="button" onClick={() => show(period, today)}>
          Hôm nay
        </button>
        <a className="button-link" href={`/api/v1/export?period=${period}&date=${date}`} download>
          Xuất Excel
        </a>
      </div>

      {content}
    </>
  )
}
