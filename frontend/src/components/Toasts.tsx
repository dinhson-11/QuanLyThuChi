import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { BudgetWarning } from '../api/types'

const AUTO_DISMISS_MS = 6000

interface Toast {
  id: number
  text: string
}

interface ToastApi {
  /** One toast per warning, using the message the backend wrote. */
  showWarnings: (warnings: BudgetWarning[]) => void
  showError: (message: string) => void
}

const ToastContext = createContext<ToastApi | null>(null)

function ToastItem({ toast, onClose }: { toast: Toast; onClose: (id: number) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onClose(toast.id), AUTO_DISMISS_MS)
    return () => clearTimeout(timer)
  }, [toast.id, onClose])

  return (
    <div className="toast">
      <span className="toast__text">{toast.text}</span>
      <button type="button" className="toast__close" aria-label="Đóng" onClick={() => onClose(toast.id)}>
        ✕
      </button>
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const close = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback((messages: string[]) => {
    if (messages.length === 0) {
      return
    }
    setToasts((current) => [...current, ...messages.map((text) => ({ id: nextId.current++, text }))])
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      showWarnings: (warnings) => show(warnings.map((warning) => warning.message)),
      showError: (message) => show([message]),
    }),
    [show],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onClose={close} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// The hook lives beside its provider on purpose; the cost is a full reload (not HMR) when this file changes.
// oxlint-disable-next-line react/only-export-components
export function useToasts(): ToastApi {
  const api = useContext(ToastContext)
  if (!api) {
    throw new Error('useToasts must be used inside <ToastProvider>')
  }
  return api
}
