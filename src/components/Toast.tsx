import type { ReactNode } from 'react'
import { CheckCircle2, Info, TriangleAlert, XCircle, X } from 'lucide-react'
import { Toaster } from 'sonner'
export { useToast } from '../lib/toast'

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        theme="light"
        position="top-right"
        visibleToasts={4}
        expand={false}
        richColors
        closeButton
        duration={Infinity}
        gap={12}
        offset={16}
        mobileOffset={12}
        containerAriaLabel="Notifications"
        icons={{
          success: <CheckCircle2 className="h-4 w-4" />,
          error: <XCircle className="h-4 w-4" />,
          warning: <TriangleAlert className="h-4 w-4" />,
          info: <Info className="h-4 w-4" />,
          close: <X className="h-4 w-4" />,
        }}
        toastOptions={{
          closeButton: true,
        }}
      />
    </>
  )
}
