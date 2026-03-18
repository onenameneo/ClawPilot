import test from 'node:test'
import assert from 'node:assert/strict'
import { getSidebarItemClassName } from './sidebarItemClassNames'

test('collapsed sidebar items stay full-width and center their content', () => {
  const className = getSidebarItemClassName(true)

  assert.ok(className.includes('w-full'))
  assert.ok(className.includes('justify-center'))
  assert.ok(className.includes('px-2'))
  assert.ok(className.includes('py-2.5'))
})

test('expanded active sidebar items keep nav emphasis styles', () => {
  const className = getSidebarItemClassName(false, true)

  assert.ok(className.includes('gap-2.5'))
  assert.ok(className.includes('text-[13px]'))
  assert.ok(className.includes('bg-red-600'))
  assert.ok(className.includes('font-semibold'))
})
