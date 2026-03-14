import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowUp, Image as ImageIcon, LoaderCircle, Paperclip, Square, X } from 'lucide-react'
import { intent, uploadFile } from '../lib/api'
import { useGatewayStore } from '../store'
import type { ContentBlock } from '../types/openclaw'

type AttachmentStatus = 'uploading' | 'ready' | 'error'

interface LocalAttachment {
  id: string
  uploadId?: string
  name: string
  mimeType: string
  sizeBytes: number
  kind: 'image'
  previewUrl?: string
  status: AttachmentStatus
  progress: number
  error?: string
}

export interface ComposeSentPayload {
  message: string
  contentBlocks: ContentBlock[]
}

interface Props {
  sessionKey: string
  onSent?: (payload: ComposeSentPayload) => void | (() => void)
}

const MAX_ATTACHMENTS = 8
const MAX_FILE_SIZE = 20 * 1024 * 1024
const COMPOSER_MIN_HEIGHT = 88
const COMPOSER_MAX_HEIGHT = 440

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'])

function extOf(filename: string): string {
  const idx = filename.lastIndexOf('.')
  if (idx < 0) return ''
  return filename.slice(idx + 1).toLowerCase()
}

function isImage(file: File): boolean {
  return file.type.startsWith('image/')
}

function isSupported(file: File): boolean {
  return isImage(file) || IMAGE_EXTENSIONS.has(extOf(file.name))
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function ComposeBox({ sessionKey, onSent }: Props) {
  const { t } = useTranslation()
  const agentRuns = useGatewayStore(s => s.agentRuns)
  const isAgentRunning = agentRuns.some(r => r.sessionKey === sessionKey && r.status === 'running')
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState<LocalAttachment[]>([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const attachmentsRef = useRef<LocalAttachment[]>([])

  useEffect(() => {
    attachmentsRef.current = attachments
  }, [attachments])

  useEffect(() => {
    return () => {
      for (const a of attachmentsRef.current) {
        if (a.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(a.previewUrl)
      }
    }
  }, [])

  const hasUploading = attachments.some((a) => a.status === 'uploading')
  const readyAttachments = attachments.filter((a) => a.status === 'ready' && a.uploadId)
  const uploadProgress = useMemo(() => {
    const uploading = attachments.filter((a) => a.status === 'uploading')
    if (uploading.length === 0) return 100
    const total = uploading.reduce((sum, item) => sum + item.progress, 0)
    return Math.round(total / uploading.length)
  }, [attachments])

  const syncTextareaHeight = () => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = '0px'
    const next = Math.min(COMPOSER_MAX_HEIGHT, el.scrollHeight)
    el.style.height = `${Math.max(COMPOSER_MIN_HEIGHT, next)}px`
  }

  const updateAttachment = (id: string, patch: Partial<LocalAttachment>) => {
    setAttachments((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const addFiles = async (files: File[]) => {
    if (files.length === 0) return
    const remaining = Math.max(0, MAX_ATTACHMENTS - attachments.length)
    const incoming = files.slice(0, remaining)
    if (incoming.length === 0) {
      setError(t('compose.maxAttachments', { max: MAX_ATTACHMENTS }))
      return
    }

    setError(null)
    for (const file of incoming) {
      if (!isSupported(file)) {
        setError(t('compose.unsupportedType', { name: file.name }))
        continue
      }
      if (file.size > MAX_FILE_SIZE) {
        setError(t('compose.fileTooLarge', { name: file.name, maxSize: formatBytes(MAX_FILE_SIZE) }))
        continue
      }

      const id = `${Date.now()}-${crypto.randomUUID()}`
      const kind: LocalAttachment['kind'] = 'image'
      const previewUrl = URL.createObjectURL(file)
      setAttachments((prev) => [
        ...prev,
        {
          id,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          kind,
          previewUrl,
          status: 'uploading',
          progress: 0,
        },
      ])

      try {
        const uploaded = await uploadFile(file, (percent) => {
          updateAttachment(id, { progress: percent, status: 'uploading' })
        })
        updateAttachment(id, {
          uploadId: uploaded.id,
          name: uploaded.name,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          status: 'ready',
          progress: 100,
          error: undefined,
        })
      } catch (e) {
        updateAttachment(id, {
          status: 'error',
          error: e instanceof Error ? e.message : t('compose.uploadFailed'),
        })
      }
    }
  }

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id)
      if (target?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((a) => a.id !== id)
    })
  }

  const send = async () => {
    const trimmed = text.trim()
    if ((!trimmed && readyAttachments.length === 0) || sending || hasUploading) return
    setSending(true)
    setError(null)

    const optimisticContentBlocks: ContentBlock[] = [
      ...(trimmed ? [{ type: 'text', text: trimmed } satisfies ContentBlock] : []),
      ...readyAttachments.map((a) => ({
        type: 'attachment',
        kind: a.kind === 'image' ? 'image' : 'file',
        name: a.name,
        mimeType: a.mimeType,
        sizeBytes: a.sizeBytes,
        previewUrl: a.previewUrl,
      } satisfies ContentBlock)),
    ]

    const rollback = onSent?.({
      message: trimmed || '[Attachment]',
      contentBlocks: optimisticContentBlocks,
    })

    const localText = trimmed
    const localAttachments = attachments
    setText('')
    setAttachments([])
    syncTextareaHeight()

    try {
      await intent('chat.send', {
        sessionKey,
        message: localText || 'Please read the attached files.',
        attachmentRefs: readyAttachments.map((a) => ({
          uploadId: a.uploadId!,
          kind: a.kind === 'image' ? 'image' : 'file',
          name: a.name,
        })),
        idempotencyKey: crypto.randomUUID(),
      })
    } catch (e) {
      if (typeof rollback === 'function') rollback()
      setText(localText)
      setAttachments(localAttachments)
      syncTextareaHeight()
      setError(e instanceof Error ? e.message : t('compose.sendFailed'))
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void send()
    }
  }

  return (
    <div className="px-0 py-0">
      {error ? <p className="text-xs text-rose-500 mb-2">{error}</p> : null}
      <div className="rounded-[1.4rem] border border-slate-200/85 bg-white/95 backdrop-blur-md shadow-[0_12px_30px_rgba(15,23,42,0.1)] p-2.5">
        {attachments.length > 0 ? (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {attachments.map((a) => (
              <span
                key={a.id}
                className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                  a.status === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : a.status === 'uploading'
                      ? 'border-amber-200 bg-amber-50 text-amber-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {a.status === 'uploading' ? (
                  <LoaderCircle size={12} className="shrink-0 animate-spin" />
                ) : (
                  <ImageIcon size={12} className="shrink-0" />
                )}
                <span className="truncate max-w-[180px]">{a.name}</span>
                <span className="text-slate-500">
                  {a.status === 'uploading' ? `${a.progress}%` : formatBytes(a.sizeBytes)}
                </span>
                <button
                  type="button"
                  onClick={() => removeAttachment(a.id)}
                  className="rounded-full p-0.5 text-slate-500 hover:text-slate-700 hover:bg-slate-200/70"
                  aria-label={`Remove ${a.name}`}
                  disabled={sending}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        {hasUploading ? (
          <div className="mb-2">
            <div className="flex items-center justify-between text-[11px] text-amber-700 mb-1">
              <span>{t('compose.uploading')}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-amber-100 overflow-hidden">
              <div className="h-full bg-amber-500 transition-[width] duration-150" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        ) : null}

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-colors disabled:opacity-40"
            aria-label="Add attachment"
            disabled={sending}
          >
            <Paperclip size={16} />
          </button>

          <textarea
            ref={textareaRef}
            className="min-h-[88px] max-h-[440px] flex-1 resize-none border-0 bg-transparent px-1.5 py-2 text-[15px] leading-6 text-slate-900 placeholder:text-slate-500 outline-none"
            rows={3}
            placeholder={hasUploading ? t('compose.uploadingPlaceholder') : t('compose.placeholder')}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              syncTextareaHeight()
            }}
            onKeyDown={handleKeyDown}
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files ?? [])
              if (files.length > 0) {
                e.preventDefault()
                void addFiles(files)
              }
            }}
            disabled={sending}
          />

          {isAgentRunning && (
            <button
              type="button"
              onClick={() => intent('chat.abort', { sessionKey })}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 transition-colors"
            >
              <Square className="w-3 h-3" fill="currentColor" />
              {t('chat.stop')}
            </button>
          )}

          <button
            type="button"
            onClick={() => void send()}
            disabled={(text.trim().length === 0 && readyAttachments.length === 0) || sending || hasUploading}
            className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white transition-all hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed"
            aria-label="Send"
          >
            <ArrowUp size={16} />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple
          accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.svg,.bmp"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            void addFiles(files)
            e.currentTarget.value = ''
          }}
        />
      </div>
      <p className="mt-1.5 px-1 text-[11px] text-slate-500">
        {t('compose.attachmentHint')}
      </p>
    </div>
  )
}
