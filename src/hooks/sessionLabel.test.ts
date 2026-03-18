import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveSessionLabel } from './sessionLabel'

test('falls back to raw key when derived title is untrusted metadata noise', () => {
  const label = resolveSessionLabel({
    key: 'agent:main:main',
    derivedTitle: 'Sender (untrusted metadata): ```json { "label": "..." }```',
    origin: { },
  })

  assert.equal(label, 'agent:main:main')
})

test('prefers displayName over all other title sources', () => {
  const label = resolveSessionLabel({
    key: 'agent:main:main',
    displayName: 'Alice / WeChat',
    derivedTitle: 'Sender (untrusted metadata): ...',
    label: 'fallback label',
    origin: { label: 'origin fallback' },
  })

  assert.equal(label, 'Alice / WeChat')
})

test('uses non-noisy derived title when it looks like a real conversation title', () => {
  const label = resolveSessionLabel({
    key: 'agent:main:main',
    derivedTitle: '项目排期讨论',
  })

  assert.equal(label, '项目排期讨论')
})
