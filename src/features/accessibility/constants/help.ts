import type { InjectionKey } from 'vue'

export const openAccessibilityHelpKey: InjectionKey<() => void> = Symbol(
  'openAccessibilityHelp',
)
