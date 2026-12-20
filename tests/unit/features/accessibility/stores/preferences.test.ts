import { describe, expect, it } from 'vitest'
import { readPreferences } from '@/features/accessibility/stores/preferences'

describe('persistent viewing preferences', () => {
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
