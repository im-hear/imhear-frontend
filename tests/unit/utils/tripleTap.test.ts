import { describe, expect, it, vi } from 'vitest'
import { createTripleTap } from '@/utils/tripleTap'

function setup() {
  const activate = vi.fn()
  const enabled = { value: true }
  const gesture = createTripleTap(activate, () => enabled.value)
  function event(time: number, overrides: Partial<PointerEvent> = {}) {
    return {
      pointerType: 'touch',
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 100,
      timeStamp: time,
      ...overrides,
    } as PointerEvent
  }
  function tap(time: number, overrides: Partial<PointerEvent> = {}, hold = 50) {
    gesture.down(event(time, overrides))
    gesture.up(event(time + hold, overrides))
  }
  return { gesture, activate, enabled, event, tap }
}

describe('triple touch invocation', () => {
  it('requires three complete taps and starts a new sequence after activation', () => {
    const { tap, activate } = setup()
    tap(0)
    tap(200)
    expect(activate).not.toHaveBeenCalled()
    tap(400)
    tap(600)
    tap(800)
    expect(activate).toHaveBeenCalledTimes(1)
    tap(1000)
    expect(activate).toHaveBeenCalledTimes(2)
  })
  it('rejects widely separated or slow taps and long presses', () => {
    const { tap, activate } = setup()
    tap(0)
    tap(900)
    tap(1100, { clientX: 300 })
    tap(1300, {}, 500)
    tap(2000)
    tap(2200)
    expect(activate).not.toHaveBeenCalled()
  })
  it('rejects a drag even when the finger returns to its start', () => {
    const { gesture, event, tap, activate } = setup()
    tap(0)
    tap(200)
    gesture.down(event(400))
    gesture.move(event(420, { clientY: 140 }))
    gesture.up(event(450))
    tap(600)
    expect(activate).not.toHaveBeenCalled()
  })
  it('does not use mouse events, interactive controls, or their descendants', () => {
    const { tap, activate } = setup()
    const button = document.createElement('button')
    const icon = document.createElement('span')
    button.append(icon)
    for (const target of [
      icon,
      document.createElement('textarea'),
      document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
      document.createElement('canvas'),
    ]) {
      tap(0)
      tap(200, { target })
      tap(400)
    }
    for (const time of [600, 800, 1000]) tap(time, { pointerType: 'mouse' })
    expect(activate).not.toHaveBeenCalled()
  })
  it('rejects multi-touch and cancellation instead of joining partial gestures', () => {
    const { gesture, event, tap, activate } = setup()
    tap(0)
    tap(200)
    gesture.down(event(400))
    gesture.down(event(410, { pointerId: 2, isPrimary: false }))
    gesture.up(event(450, { pointerId: 2, isPrimary: false }))
    gesture.up(event(460))
    tap(600)
    gesture.down(event(800))
    gesture.cancel(event(810))
    tap(1000)
    expect(activate).not.toHaveBeenCalled()
  })
  it('disabling between taps clears a partial sequence', () => {
    const { tap, activate, enabled } = setup()
    tap(0)
    tap(200)
    enabled.value = false
    tap(400)
    enabled.value = true
    tap(600)
    tap(800)
    expect(activate).not.toHaveBeenCalled()
  })
})
