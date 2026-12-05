import { reactive, readonly } from 'vue'

export type Preferences = {
  mode: 'large' | 'voice'
  theme: 'default' | 'light' | 'dark'
  fontScale: number
  speech: boolean
  sound: boolean
  tripleTap: boolean
  screenReader: boolean
  assistedNavigation: boolean
  autoHelp: boolean
  focusSpeech: boolean
}
const key = 'imhear.preferences.v1'
const defaults: Preferences = {
  mode: 'large',
  theme: 'default',
  fontScale: 1,
  speech: false,
  sound: true,
  tripleTap: true,
  screenReader: false,
  assistedNavigation: false,
  autoHelp: true,
  focusSpeech: true,
}

export function readPreferences(
  storage: Pick<Storage, 'getItem'>,
): Preferences {
  try {
    const value: unknown = JSON.parse(storage.getItem(key) ?? 'null')
    if (!value || typeof value !== 'object' || Array.isArray(value))
      return { ...defaults }
    const data = value as Record<string, unknown>
    return {
      mode: data.mode === 'voice' ? 'voice' : 'large',
      theme:
        data.theme === 'light' || data.theme === 'dark'
          ? data.theme
          : 'default',
      fontScale:
        typeof data.fontScale === 'number' &&
        [1, 1.125, 1.25, 1.5, 2].includes(data.fontScale)
          ? data.fontScale
          : 1,
      speech: typeof data.speech === 'boolean' ? data.speech : false,
      sound: typeof data.sound === 'boolean' ? data.sound : true,
      tripleTap: typeof data.tripleTap === 'boolean' ? data.tripleTap : true,
      screenReader:
        typeof data.screenReader === 'boolean' ? data.screenReader : false,
      assistedNavigation:
        typeof data.assistedNavigation === 'boolean'
          ? data.assistedNavigation
          : false,
      autoHelp: typeof data.autoHelp === 'boolean' ? data.autoHelp : true,
      focusSpeech:
        typeof data.focusSpeech === 'boolean' ? data.focusSpeech : true,
    }
  } catch {
    return { ...defaults }
  }
}

function initial(): Preferences {
  try {
    return readPreferences(window.localStorage)
  } catch {
    return { ...defaults }
  }
}
const state = reactive<Preferences>(initial())
export const preferences = readonly(state)
export function updatePreferences(value: Partial<Preferences>) {
  Object.assign(state, value)
  try {
    localStorage.setItem(key, JSON.stringify(state))
  } catch {
    /* Settings still work for this visit in private/restricted storage. */
  }
}
