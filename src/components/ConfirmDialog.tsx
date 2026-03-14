import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'default'
  onConfirm: () => void | Promise<void>
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'default',
  onConfirm,
}: ConfirmDialogProps) {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(false)

  const handleConfirm = async () => {
    setLoading(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } finally {
      setLoading(false)
    }
  }

  const isDanger = variant === 'danger'

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 bg-black/30 backdrop-blur-[2px] z-50" />
        <Dialog.Content className="dialog-content fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md panel-card p-6">
            <div className="flex gap-3">
              {isDanger && (
                <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                </div>
              )}
              <div className="min-w-0">
                <Dialog.Title className="text-sm font-semibold text-slate-900">
                  {title}
                </Dialog.Title>
                {description && (
                  <Dialog.Description className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    {description}
                  </Dialog.Description>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => onOpenChange(false)}
                className="soft-btn-secondary px-4 py-2 text-xs"
              >
                {cancelLabel ?? t('common.cancel')}
              </button>
              <button
                onClick={handleConfirm}
                disabled={loading}
                className={`soft-btn px-4 py-2 text-xs font-medium text-white flex items-center gap-1.5 disabled:opacity-50 ${
                  isDanger
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {confirmLabel ?? t('common.confirm')}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
