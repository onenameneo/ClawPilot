import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useGatewayStore } from '../../store'
import { useAgentSessionsByBucket, useSessionTranscript } from '../../hooks/useSessions'
import { useSessionStream, useStreamStore } from '../../hooks/useSessionStream'
import { SessionList, type SessionListView } from '../../components/SessionList'
import { ChatTranscript } from '../../components/ChatTranscript'
import { ComposeBox, type ComposeSentPayload } from '../../components/ComposeBox'
import { api } from '../../lib/api'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useToast } from '../../lib/toast'
import type { Session, SessionTranscript, SessionMessage } from '../../types/openclaw'
import { resolveAgentSessionTarget } from './agentSessionTarget'

interface HiddenSessionsState {
  keys: string[]
  ids: string[]
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function normalizeToken(value: string | undefined | null): string {
  return typeof value === 'string' ? value.trim() : ''
}

function parseHiddenSessions(raw: string | null): HiddenSessionsState {
  if (!raw) return { keys: [], ids: [] }
  const parsed = JSON.parse(raw) as unknown

  // Backward compatibility: old payload was string[] of keys.
  if (Array.isArray(parsed)) {
    return {
      keys: parsed.filter((v): v is string => typeof v === 'string' && v.length > 0),
      ids: [],
    }
  }

  if (parsed && typeof parsed === 'object') {
    const keys = Array.isArray((parsed as { keys?: unknown }).keys)
      ? (parsed as { keys: unknown[] }).keys.filter((v): v is string => typeof v === 'string' && v.length > 0)
      : []
    const ids = Array.isArray((parsed as { ids?: unknown }).ids)
      ? (parsed as { ids: unknown[] }).ids.filter((v): v is string => typeof v === 'string' && v.length > 0)
      : []
    return { keys, ids }
  }

  return { keys: [], ids: [] }
}

function parseSessionView(raw: string | null): SessionListView {
  if (raw === 'chat' || raw === 'task') return raw
  return 'chat'
}

function isTaskLike(category: Session['category']): boolean {
  return category === 'task' || category === 'system'
}

export function AgentSessions() {
  const { t } = useTranslation()
  const { agentId } = useParams()
  const { activeSessionId, setActiveSessionId } = useGatewayStore()
  const qc = useQueryClient()
  const [resettingSessionKey, setResettingSessionKey] = useState<string | null>(null)
  const [hiddenSessions, setHiddenSessions] = useState<HiddenSessionsState>({ keys: [], ids: [] })
  const [sessionView, setSessionView] = useState<SessionListView>('chat')
  const [confirmAction, setConfirmAction] = useState<{ title: string; description: string; onConfirm: () => void | Promise<void>; variant?: 'danger' | 'default' } | null>(null)
  const { toast } = useToast()

  const hiddenStorageKey = useMemo(
    () => `clawpilot-hidden-sessions:${agentId ?? 'unknown'}`,
    [agentId]
  )
  const viewStorageKey = useMemo(
    () => `clawpilot-session-view:${agentId ?? 'unknown'}`,
    [agentId]
  )

  useEffect(() => {
    try {
      const raw = localStorage.getItem(hiddenStorageKey)
      setHiddenSessions(parseHiddenSessions(raw))
    } catch {
      setHiddenSessions({ keys: [], ids: [] })
    }
  }, [hiddenStorageKey])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(viewStorageKey)
      setSessionView(parseSessionView(raw))
    } catch {
      setSessionView('chat')
    }
  }, [viewStorageKey])

  useEffect(() => {
    try {
      localStorage.setItem(hiddenStorageKey, JSON.stringify(hiddenSessions))
    } catch {
      // ignore persistence failures
    }
  }, [hiddenStorageKey, hiddenSessions])

  useEffect(() => {
    try {
      localStorage.setItem(viewStorageKey, sessionView)
    } catch {
      // ignore persistence failures
    }
  }, [sessionView, viewStorageKey])

  const {
    data: pagedSessions,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useAgentSessionsByBucket(agentId, sessionView, 50)

  const loadedSessions = useMemo(
    () => pagedSessions?.pages.flatMap((page) => page.items) ?? [],
    [pagedSessions]
  )

  const backendCounts = useMemo(
    () => pagedSessions?.pages[0]?.counts ?? { chat: 0, task: 0, total: 0 },
    [pagedSessions]
  )

  const hiddenKeySet = useMemo(
    () => new Set(hiddenSessions.keys.map(normalizeToken).filter(Boolean)),
    [hiddenSessions.keys]
  )
  const hiddenIdSet = useMemo(
    () => new Set(hiddenSessions.ids.map(normalizeToken).filter(Boolean)),
    [hiddenSessions.ids]
  )
  const hiddenCount = useMemo(
    () =>
      new Set([
        ...Array.from(hiddenKeySet).map((v) => `k:${v}`),
        ...Array.from(hiddenIdSet).map((v) => `i:${v}`),
      ]).size,
    [hiddenIdSet, hiddenKeySet]
  )

  const visibleSessions = useMemo(
    () =>
      loadedSessions.filter((s) => {
        const key = normalizeToken(s.key)
        const id = normalizeToken(s.id)
        return !hiddenKeySet.has(key) && !hiddenIdSet.has(id)
      }),
    [loadedSessions, hiddenIdSet, hiddenKeySet]
  )

  const hiddenLoadedChatCount = useMemo(
    () => loadedSessions.filter((s) => s.category === 'chat' && (hiddenKeySet.has(normalizeToken(s.key)) || hiddenIdSet.has(normalizeToken(s.id)))).length,
    [hiddenIdSet, hiddenKeySet, loadedSessions]
  )
  const hiddenLoadedTaskCount = useMemo(
    () => loadedSessions.filter((s) => isTaskLike(s.category) && (hiddenKeySet.has(normalizeToken(s.key)) || hiddenIdSet.has(normalizeToken(s.id)))).length,
    [hiddenIdSet, hiddenKeySet, loadedSessions]
  )

  const sessionCounts = useMemo(
    () => ({
      chat: Math.max(0, backendCounts.chat - hiddenLoadedChatCount),
      task: Math.max(0, backendCounts.task - hiddenLoadedTaskCount),
    }),
    [backendCounts.chat, backendCounts.task, hiddenLoadedChatCount, hiddenLoadedTaskCount]
  )

  const activeSession = useMemo(() => {
    const active = normalizeToken(activeSessionId)
    if (!active) return null
    return visibleSessions.find((s) => normalizeToken(s.key) === active || normalizeToken(s.id) === active) ?? null
  }, [activeSessionId, visibleSessions])

  const sessionTarget = useMemo(
    () =>
      resolveAgentSessionTarget({
        agentId,
        activeSessionId,
        activeSession,
        sessionView,
      }),
    [activeSession, activeSessionId, agentId, sessionView]
  )

  const { data: transcript, isLoading: transcriptLoading } = useSessionTranscript(sessionTarget.sessionKey)
  useSessionStream(sessionTarget.sessionKey)
  const { liveEvents, isStreaming, statusLabel } = useStreamStore()

  useEffect(() => {
    if (!activeSessionId) return
    const active = normalizeToken(activeSessionId)
    const stillVisible = visibleSessions.some((s) => normalizeToken(s.key) === active || normalizeToken(s.id) === active)
    if (!stillVisible) setActiveSessionId(null)
  }, [activeSessionId, setActiveSessionId, visibleSessions])

  const hideSession = (session: Session) => {
    const normalizedKey = normalizeToken(session.key)
    const normalizedId = normalizeToken(session.id)
    setHiddenSessions((prev) => {
      const keys = normalizedKey && !prev.keys.includes(normalizedKey) ? [...prev.keys, normalizedKey] : prev.keys
      const ids = normalizedId && !prev.ids.includes(normalizedId) ? [...prev.ids, normalizedId] : prev.ids
      return { keys, ids }
    })
  }

  const handleRestoreHidden = () => {
    if (hiddenCount <= 0) return
    setConfirmAction({
      title: t('agentSessions.restoreConfirm'),
      description: '',
      onConfirm: () => {
        setHiddenSessions({ keys: [], ids: [] })
        void Promise.all([
          qc.invalidateQueries({ queryKey: ['sessions', 'agent', agentId] }),
          qc.invalidateQueries({ queryKey: ['sessions'] }),
        ])
      },
    })
  }

  const resetSessionRemotely = async (session: Session) => {
    await api('/intents/sessions.reset', {
      method: 'POST',
      body: JSON.stringify({ key: normalizeToken(session.key) }),
    })
  }

  const handleResetSession = (session: Session) => {
    if (resettingSessionKey) return

    const isChatSession = session.category === 'chat'
    const actionLabel = isChatSession ? t('agentSessions.resetSession') : t('agentSessions.hideRecord')
    const confirmText = isChatSession
      ? t('agentSessions.resetConfirm', { label: session.label ?? session.id })
      : t('agentSessions.hideConfirm', { label: session.label ?? session.id })

    setConfirmAction({
      title: actionLabel,
      description: confirmText,
      variant: 'danger',
      onConfirm: async () => {
        setResettingSessionKey(session.key)
        try {
          if (isChatSession) {
            await resetSessionRemotely(session)
            qc.setQueryData<SessionTranscript>(['session', session.key], {
              sessionId: session.key,
              messages: [],
            })
          }

          const active = normalizeToken(activeSessionId)
          const sessionKey = normalizeToken(session.key)
          const sessionId = normalizeToken(session.id)
          if (active === sessionKey || active === sessionId) {
            setActiveSessionId(null)
          }

          hideSession(session)

          const invalidations: Array<Promise<unknown>> = [
            qc.invalidateQueries({ queryKey: ['sessions', 'agent', agentId] }),
            qc.invalidateQueries({ queryKey: ['sessions'] }),
          ]

          if (isChatSession) {
            invalidations.push(qc.invalidateQueries({ queryKey: ['session', session.key] }))
          }

          await Promise.all(invalidations)
        } catch (e) {
          const message = getErrorMessage(e)
          toast({ title: t('agentSessions.actionFailed', { action: actionLabel, message }), variant: 'error' })
        } finally {
          setResettingSessionKey(null)
        }
      },
    })
  }

  const handleSent = (payload: ComposeSentPayload) => {
    if (!sessionTarget.sessionKey) return
    const sessionKey = sessionTarget.sessionKey
    if (!activeSessionId) setActiveSessionId(sessionKey)
    const optimisticId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

    qc.setQueryData<SessionTranscript>(['session', sessionKey], (old) => {
      const optimistic: SessionMessage = {
        id: optimisticId,
        role: 'user',
        content: payload.contentBlocks,
        timestamp: Date.now(),
      }
      if (!old) {
        return { sessionId: sessionKey, messages: [optimistic] }
      }
      return { ...old, messages: [...old.messages, optimistic] }
    })

    return () => {
      qc.setQueryData<SessionTranscript>(['session', sessionKey], (old) => {
        if (!old) return old
        return {
          ...old,
          messages: old.messages.filter((msg) => msg.id !== optimisticId),
        }
      })
    }
  }

  if (isLoading) return <div className="page-wrap text-slate-500 text-sm">{t('agentSessions.loadingSessions')}</div>

  return (
    <div className="flex h-full overflow-hidden">
      <SessionList
        sessions={visibleSessions}
        activeId={activeSessionId}
        resettingKey={resettingSessionKey}
        onReset={(session) => void handleResetSession(session)}
        onSelect={(id) => {
          const selected = visibleSessions.find((s) => s.id === id)
          setActiveSessionId(selected?.key ?? id)
        }}
        view={sessionView}
        counts={sessionCounts}
        onViewChange={setSessionView}
        hiddenCount={hiddenCount}
        onRestoreHidden={handleRestoreHidden}
        hasMore={!!hasNextPage}
        loadingMore={isFetchingNextPage}
        onLoadMore={() => void fetchNextPage()}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {!sessionTarget.sessionKey ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center panel-card px-7 py-8">
              <p className="text-slate-700 text-sm font-medium">{t('agentSessions.selectSession')}</p>
              <p className="text-slate-500 text-xs mt-1">{t('agentSessions.sessionCount', { count: visibleSessions.length })}</p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 relative overflow-hidden">
              {transcriptLoading && !transcript ? (
                <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm">{t('common.loading')}</div>
              ) : transcript ? (
                <ChatTranscript
                  transcript={transcript}
                  liveEvents={liveEvents}
                  isStreaming={isStreaming}
                  statusLabel={statusLabel}
                  floatingComposer={sessionTarget.category === 'chat'}
                  floatingReadonlyHint={sessionTarget.category !== 'chat'}
                />
              ) : sessionTarget.isDraftMainSession ? (
                <div className="absolute inset-0 flex items-center justify-center px-6">
                  <div className="text-center panel-card px-7 py-8 max-w-md">
                    <p className="text-slate-700 text-sm font-medium">{t('chat.startConversation')}</p>
                    <p className="text-slate-500 text-xs mt-1">{sessionTarget.sessionKey}</p>
                  </div>
                </div>
              ) : null}
              {sessionTarget.category === 'chat' ? (
                <div className="absolute inset-x-0 bottom-0 z-20 px-3 pb-3 md:px-4 md:pb-4 pointer-events-none">
                  <div className="pointer-events-auto w-full max-w-3xl mx-auto">
                    <ComposeBox sessionKey={sessionTarget.sessionKey} onSent={handleSent} />
                  </div>
                </div>
              ) : (
                <div className="absolute inset-x-0 bottom-0 z-10 px-4 pb-3">
                  <div className="rounded-xl border border-slate-200/80 bg-white/70 backdrop-blur-sm px-4 py-3 text-xs text-slate-500">
                    {t('agentSessions.readonlyHint')}
                  </div>
                </div>
              )}
              <div className="h-2" />
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={open => { if (!open) setConfirmAction(null) }}
        title={confirmAction?.title ?? ''}
        description={confirmAction?.description}
        variant={confirmAction?.variant ?? 'default'}
        onConfirm={async () => { await confirmAction?.onConfirm() }}
      />
    </div>
  )
}
