import { act, fireEvent, render, screen } from '@testing-library/react'
import type { BudgetWarning } from '../api/types'
import { ToastProvider, useToasts } from './Toasts'

function Buttons({ warnings }: { warnings: BudgetWarning[] }) {
  const { showWarnings, showError } = useToasts()
  return (
    <>
      <button onClick={() => showWarnings(warnings)}>warn</button>
      <button onClick={() => showError('Không kết nối được máy chủ')}>fail</button>
    </>
  )
}

const dailyWarning: BudgetWarning = {
  kind: 'DAILY',
  limit: 200000,
  spent: 250000,
  overBy: 50000,
  message: 'Chi tiêu hôm nay vượt ngân sách 50.000đ',
}
const categoryWarning: BudgetWarning = {
  kind: 'CATEGORY',
  limit: 1000000,
  spent: 1200000,
  overBy: 200000,
  message: 'Ăn uống vượt hạn mức 200.000đ',
}

function setup(warnings: BudgetWarning[] = [dailyWarning, categoryWarning]) {
  render(
    <ToastProvider>
      <Buttons warnings={warnings} />
    </ToastProvider>,
  )
}

describe('Toasts', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('rendersAPoliteStatusRegionBeforeAnyToastExists', () => {
    setup()

    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toBeEmptyDOMElement()
  })

  it('showsOneToastPerWarningMessage', () => {
    setup()

    fireEvent.click(screen.getByRole('button', { name: 'warn' }))

    const region = screen.getByRole('status')
    expect(region).toHaveTextContent(dailyWarning.message)
    expect(region).toHaveTextContent(categoryWarning.message)
  })

  it('showsErrorMessage', () => {
    setup()

    fireEvent.click(screen.getByRole('button', { name: 'fail' }))

    expect(screen.getByRole('status')).toHaveTextContent('Không kết nối được máy chủ')
  })

  it('showsNothingForAnEmptyWarningList', () => {
    setup([])

    fireEvent.click(screen.getByRole('button', { name: 'warn' }))

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('closesOnlyTheToastWhoseCloseButtonWasClicked', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'warn' }))

    fireEvent.click(screen.getAllByRole('button', { name: 'Đóng' })[0])

    const region = screen.getByRole('status')
    expect(region).not.toHaveTextContent(dailyWarning.message)
    expect(region).toHaveTextContent(categoryWarning.message)
  })

  it('dismissesAfterSixSeconds', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'fail' }))

    act(() => {
      vi.advanceTimersByTime(5999)
    })
    expect(screen.getByRole('status')).toHaveTextContent('Không kết nối được máy chủ')

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('startsEachToastsTimerFromItsOwnArrival', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'warn' }))
    act(() => {
      vi.advanceTimersByTime(4000)
    })
    fireEvent.click(screen.getByRole('button', { name: 'fail' }))

    act(() => {
      vi.advanceTimersByTime(2000)
    })

    const region = screen.getByRole('status')
    expect(region).not.toHaveTextContent(dailyWarning.message)
    expect(region).toHaveTextContent('Không kết nối được máy chủ')
  })
})
