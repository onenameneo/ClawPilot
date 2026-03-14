import { createContext, useCallback, useContext, useState } from 'react'
import * as T from '@radix-ui/react-toast'
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from 'lucide-react'

type ToastVariant = 'success' | 'error' | 'warning' | 'info'

interface ToastItem {
  id: number
  title: string
  description?: string
  variant: ToastVariant
}

interface ToastContextValue {
  toast: (opts: { title: string; description?: string; variant?: ToastVariant }) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}

let nextId = 0

const VARIANT_STYLES: Record<ToastVariant, { icon: typeof Info; iconColor: string; border: string }> = {
  success: { icon: CheckCircle2, iconColor: 'text-emerald-500', border: 'border-l-emerald-500' },
  error: { icon: XCircle, iconColor: 'text-red-500', border: 'border-l-red-500' },
  warning: { icon: AlertTriangle, iconColor: 'text-amber-500', border: 'border-l-amber-500' },
  info: { icon: Info, iconColor: 'text-blue-500', border: 'border-l-blue-500' },
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const toast = useCallback(({ title, description, variant = 'info' }: { title: string; description?: string; variant?: ToastVariant }) => {
    const id = ++nextId
    setToasts(prev => [...prev, { id, title, description, variant }])
  }, [])

  const handleRemove = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={{ toast }}>
      <T.Provider duration={4000}>
        {children}
        {toasts.map(item => {
          const v = VARIANT_STYLES[item.variant]
          const Icon = v.icon
          return (
            <T.Root
              key={item.id}
              open
              onOpenChange={open => { if (!open) handleRemove(item.id) }}
              className={`panel-card border-l-[3px] ${v.border} px-4 py-3 flex items-start gap-3 data-[state=open]:animate-[slideIn_200ms] data-[state=closed]:animate-[slideOut_150ms] data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=cancel]:translate-x-0 data-[swipe=end]:animate-[slideOut_150ms]`}
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${v.iconColor}`} />
              <div className="flex-1 min-w-0">
                <T.Title className="text-sm font-semibold text-slate-900">{item.title}</T.Title>
                {item.description && (
                  <T.Description className="text-xs text-slate-500 mt-0.5">{item.description}</T.Description>
                )}
              </div>
              <T.Close asChild>
                <button className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors shrink-0">
                  <X className="w-3.5 h-3.5" />
                </button>
              </T.Close>
            </T.Root>
          )
        })}
        <T.Viewport className="fixed bottom-4 right-4 flex flex-col gap-2 w-[360px] max-w-[calc(100vw-2rem)] z-[100] outline-none" />
      </T.Provider>
    </ToastContext.Provider>
  )
}
