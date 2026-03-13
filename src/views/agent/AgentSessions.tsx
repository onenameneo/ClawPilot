import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useGatewayStore } from '../../store'
import { useAgentSessionsByBucket, useSessionTranscript } from '../../hooks/useSessions'
import { useSessionStream, useStreamStore } from '../../hooks/useSessionStream'
import { SessionList, type SessionListView } from '../../components/SessionList'
import { ChatTranscript } from '../../components/ChatTranscript'
import { ComposeBox } from '../../components/ComposeBox'
import { api } from '../../lib/api'
import type { Session, SessionTranscript, SessionMessage } from '../../types/openclaw'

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
  const { agentId } = useParams()
  const { activeSessionId, setActiveSessionId } = useGatewayStore()
  const qc = useQueryClient()
  const [resettingSessionKey, setResettingSessionKey] = useState<string | null>(null)
  const [hiddenSessions, setHiddenSessions] = useState<HiddenSessionsState>({ keys: [], ids: [] })
  const [sessionView, setSessionView] = useState<SessionListView>('chat')

  const hiddenStorageKey = useMemo(
    () => `claw-manager-hidden-sessions:${agentId ?? 'unknown'}`,
    [agentId]
  )
  const viewStorageKey = useMemo(
    () => `claw-manager-session-view:${agentId ?? 'unknown'}`,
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

  const { data: transcript, isLoading: transcriptLoading } = useSessionTranscript(activeSessionId)
  useSessionStream(activeSessionId)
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
    if (!window.confirm('恢复当前 Agent 下所有已隐藏会话？')) return
    setHiddenSessions({ keys: [], ids: [] })
    void Promise.all([
      qc.invalidateQueries({ queryKey: ['sessions', 'agent', agentId] }),
      qc.invalidateQueries({ queryKey: ['sessions'] }),
    ])
  }

  const resetSessionRemotely = async (session: Session) => {
    await api('/intents/sessions.reset', {
      method: 'POST',
      body: JSON.stringify({ key: normalizeToken(session.key) }),
    })
  }

  const handleResetSession = async (session: Session) => {
    if (resettingSessionKey) return

    const isChatSession = session.category === 'chat'
    const actionLabel = isChatSession ? '重置会话' : '隐藏记录'
    const confirmText = isChatSession
      ? `重置会话「${session.label ?? session.id}」并从当前列表隐藏？`
      : `隐藏记录「${session.label ?? session.id}」？该操作仅影响当前列表展示。`

    if (!window.confirm(confirmText)) return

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
      window.alert(`${actionLabel}失败：${message}`)
    } finally {
      setResettingSessionKey(null)
    }
  }

  const handleSent = (message: string) => {
    if (!activeSessionId) return
    const sessionKey = activeSessionId
    const optimisticId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

    qc.setQueryData<SessionTranscript>(['session', sessionKey], (old) => {
      const optimistic: SessionMessage = {
        id: optimisticId,
        role: 'user',
        content: [{ type: 'text', text: message }],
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

  if (isLoading) return <div className="page-wrap text-slate-500 text-sm">Loading sessions…</div>

  return (
    <div className="flex h-full">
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
      <div className="flex-1 flex flex-col min-w-0">
        {!activeSessionId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center panel-card px-7 py-8">
              <p className="text-slate-700 text-sm font-medium">选择一个会话</p>
              <p className="text-slate-500 text-xs mt-1">当前视图共 {visibleSessions.length} 条（已加载）</p>
            </div>
          </div>
        ) : (
          <>
            {transcriptLoading && !transcript ? (
              <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">Loading…</div>
            ) : transcript ? (
              <ChatTranscript transcript={transcript} liveEvents={liveEvents} isStreaming={isStreaming} statusLabel={statusLabel} />
            ) : null}
            {activeSession?.category === 'chat' ? (
              <ComposeBox sessionKey={activeSessionId} onSent={handleSent} />
            ) : (
              <div className="border-t border-slate-200/70 bg-white/40 px-4 py-3 text-xs text-slate-500">
                当前为任务/系统记录会话，默认只读展示。
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
