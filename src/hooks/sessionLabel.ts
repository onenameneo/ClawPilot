interface SessionLabelInput {
  key: string
  displayName?: string
  derivedTitle?: string
  label?: string
  origin?: { label?: string }
}

const NOISY_DERIVED_TITLE_RE = /(untrusted metadata|sendername|conversationlabel|sender\s*\(|^sender\s*:)/i

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function isUsableDerivedTitle(value: string | undefined): value is string {
  const trimmed = clean(value)
  return Boolean(trimmed && !NOISY_DERIVED_TITLE_RE.test(trimmed))
}

export function resolveSessionLabel(input: SessionLabelInput): string {
  const displayName = clean(input.displayName)
  if (displayName) return displayName

  if (isUsableDerivedTitle(input.derivedTitle)) return input.derivedTitle.trim()

  const label = clean(input.label)
  if (label) return label

  const originLabel = clean(input.origin?.label)
  if (originLabel) return originLabel

  return input.key
}
