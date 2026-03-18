import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveAgentSessionTarget } from './agentSessionTarget'

test('uses active session when one is selected', () => {
  const result = resolveAgentSessionTarget({
    agentId: 'main',
    activeSessionId: 'agent:main:custom',
    activeSession: {
      id: '1',
      key: 'agent:main:custom',
      category: 'chat',
    },
    sessionView: 'chat',
  })

  assert.deepEqual(result, {
    sessionKey: 'agent:main:custom',
    category: 'chat',
    isDraftMainSession: false,
  })
})

test('falls back to the agent main session in empty chat view', () => {
  const result = resolveAgentSessionTarget({
    agentId: 'main',
    activeSessionId: null,
    activeSession: null,
    sessionView: 'chat',
  })

  assert.deepEqual(result, {
    sessionKey: 'agent:main:main',
    category: 'chat',
    isDraftMainSession: true,
  })
})

test('does not create a draft session target in task view', () => {
  const result = resolveAgentSessionTarget({
    agentId: 'main',
    activeSessionId: null,
    activeSession: null,
    sessionView: 'task',
  })

  assert.deepEqual(result, {
    sessionKey: null,
    category: null,
    isDraftMainSession: false,
  })
})
