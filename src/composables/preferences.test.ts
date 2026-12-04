import { describe, expect, it } from 'vitest'
import { readPreferences } from './preferences'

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
})
