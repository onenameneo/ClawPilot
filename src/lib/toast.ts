import { toast as sonnerToast } from 'sonner'

export type ToastVariant = 'success' | 'error' | 'warning' | 'info'

export interface ToastPayload {
  title: string
  description?: string
  variant?: ToastVariant
}

function showToast({ title, description, variant = 'info' }: ToastPayload) {
  const notify =
    variant === 'success'
      ? sonnerToast.success
      : variant === 'error'
        ? sonnerToast.error
        : variant === 'warning'
          ? sonnerToast.warning
          : sonnerToast.info

  return notify(title, {
    description,
    closeButton: true,
  })
}

export function useToast() {
  return { toast: showToast }
}

export { showToast }
