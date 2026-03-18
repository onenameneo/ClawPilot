import test from 'node:test'
import assert from 'node:assert/strict'
import { getTranscriptBottomPaddingClass } from './ChatTranscript'

test('reserves bottom space for readonly floating hint', () => {
  assert.equal(
    getTranscriptBottomPaddingClass({ floatingReadonlyHint: true }),
    'pb-24 md:pb-28',
  )
})

test('composer padding still takes precedence when present', () => {
  assert.equal(
    getTranscriptBottomPaddingClass({ floatingComposer: true, floatingReadonlyHint: true }),
    'pb-72 md:pb-80',
  )
})
