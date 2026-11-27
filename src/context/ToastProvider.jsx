import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { ToastContext } from './ToastContext.js'

function ToastItem({ toast, onDismiss }) {
  const [paused, setPaused] = useState(false)
  const [busyAction, setBusyAction] = useState(false)
  const duration = toast.duration ?? (toast.action ? 6500 : 4000)

  useEffect(() => {
    if (paused || duration <= 0) return undefined
    const timer = setTimeout(() => onDismiss(toast.id), duration)
    return () => clearTimeout(timer)
  }, [duration, onDismiss, paused, toast.id])

  async function handleAction() {
    if (!toast.action?.onClick || busyAction) return
    setBusyAction(true)
    try {
      await toast.action.onClick()
    } finally {
      setBusyAction(false)
      onDismiss(toast.id)
    }
  }

  const isError = toast.variant === 'error'
  const Icon = isError ? AlertCircle : toast.variant === 'info' ? Info : CheckCircle2

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`pointer-events-auto flex w-full max-w-[390px] items-center gap-3 rounded-[12px] border px-4 py-3 shadow-lg transition-all ${
        isError
          ? 'border-error/40 bg-surface text-text'
          : 'border-border bg-surface text-text'
      }`}
    >
      <Icon
        size={18}
        className={`shrink-0 ${isError ? 'text-error' : toast.variant === 'info' ? 'text-brand' : 'text-success'}`}
        aria-hidden="true"
      />
      <p className="m-0 min-w-0 flex-1 text-[13px] font-medium leading-[1.45] text-text">
        {toast.message}
      </p>
      {toast.action && (
        <button
          type="button"
          disabled={busyAction}
          onClick={handleAction}
          className="min-h-[40px] shrink-0 rounded-[8px] border-0 bg-brand-soft px-3 py-1.5 text-[13px] font-bold text-brand hover:bg-brand-chip disabled:opacity-60"
        >
          {busyAction ? 'Working…' : toast.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="grid min-h-[40px] min-w-[40px] shrink-0 place-items-center rounded-[8px] border-0 bg-transparent text-muted hover:bg-page hover:text-text"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(({ message, variant = 'success', action = null, duration }) => {
    idRef.current += 1
    const id = idRef.current
    setToasts((current) => [...current.slice(-3), { id, message, variant, action, duration }])
    return id
  }, [])

  const value = useMemo(() => ({ showToast, dismiss }), [dismiss, showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex flex-col items-center gap-2 px-4 max-[640.01px]:bottom-20 sm:items-end sm:px-6"
        aria-label="Notifications"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export default ToastProvider
