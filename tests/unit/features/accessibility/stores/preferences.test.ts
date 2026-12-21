import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import {
  readPreferences,
  usePreferencesStore,
} from '@/features/accessibility/stores/preferences'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('persistent viewing preferences', () => {
  it('owns independent settings for each app and persists only the existing settings schema', () => {
    const first = usePreferencesStore(createPinia())
    const second = usePreferencesStore(createPinia())
    first.updatePreferences({ mode: 'voice', fontScale: 1.5 })
    expect(second.preferences.mode).toBe('large')
    expect(second.preferences.fontScale).toBe(1)
    expect(JSON.parse(localStorage.getItem('imhear.preferences.v1')!)).toEqual(
      first.preferences,
    )
    const reloaded = usePreferencesStore(createPinia())
    expect(reloaded.preferences.mode).toBe('voice')
    expect(reloaded.preferences.fontScale).toBe(1.5)
  })
  it('retains usable in-memory settings when persistent storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const store = usePreferencesStore(createPinia())
    expect(store.preferences.theme).toBe('default')
    expect(() => store.updatePreferences({ theme: 'dark' })).not.toThrow()
    expect(store.preferences.theme).toBe('dark')
  })
  it('recovers from corrupted storage', () => {
    expect(readPreferences({ getItem: () => '{broken' }).theme).toBe('default')
  })
  it('keeps theme, sound and font size independent from exploration mode', () => {
    const value = readPreferences({
      getItem: () =>
        JSON.stringify({
          mode: 'voice',
          theme: 'dark',
          fontScale: 1.25,
          speech: false,
          sound: true,
        }),
    })
    expect(value).toEqual({
      mode: 'voice',
      theme: 'dark',
      fontScale: 1.25,
      speech: false,
      sound: true,
      tripleTap: true,
      agentShortcut: true,
      screenReader: false,
      voiceHelpSeen: false,
      focusSpeech: true,
    })
  })
  it('does not trust unknown enum values or coerce strings into booleans', () => {
    const value = readPreferences({
      getItem: () =>
        JSON.stringify({
          theme: 'purple',
          mode: 'admin',
          fontScale: 99,
          speech: 'yes',
        }),
    })
    expect(value.theme).toBe('default')
    expect(value.mode).toBe('large')
    expect(value.fontScale).toBe(1)
    expect(value.speech).toBe(false)
  })
  it('preserves an explicit gesture opt-out without changing voice or sound', () => {
    const value = readPreferences({
      getItem: () =>
        JSON.stringify({ tripleTap: false, speech: true, sound: false }),
    })
    expect(value.tripleTap).toBe(false)
    expect(value.speech).toBe(true)
    expect(value.sound).toBe(false)
  })
  it('keeps screen reader and first voice guidance state while ignoring retired settings', () => {
    const value = readPreferences({
      getItem: () =>
        JSON.stringify({
          screenReader: true,
          assistedNavigation: true,
          autoHelp: false,
          voiceHelpSeen: true,
          speech: false,
        }),
    })
    expect(value.screenReader).toBe(true)
    expect(value.voiceHelpSeen).toBe(true)
    expect(value).not.toHaveProperty('assistedNavigation')
    expect(value).not.toHaveProperty('autoHelp')
    expect(value.speech).toBe(false)
    const invalid = readPreferences({
      getItem: () =>
        JSON.stringify({
          screenReader: 'true',
          assistedNavigation: 1,
          autoHelp: 'false',
          voiceHelpSeen: 'true',
        }),
    })
    expect(invalid.screenReader).toBe(false)
    expect(invalid.voiceHelpSeen).toBe(false)
    expect(
      readPreferences({
        getItem: () =>
          JSON.stringify({ focusSpeech: false, assistedNavigation: false }),
      }).focusSpeech,
    ).toBe(false)
  })
})
