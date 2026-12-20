// Adjustable interaction defaults; validate timing on real assistive devices.
const maxGap = 600
const maxHold = 350
const maxMovement = 16
const maxDistance = 72
const controls =
  'button, a, input, textarea, select, label, summary, svg, canvas, [role="button"], [role="link"], [role="switch"], [role="slider"], [role="tab"], [role="checkbox"], [contenteditable]:not([contenteditable="false"])'

export function createTripleTap(activate: () => void, enabled: () => boolean) {
  let current: { id: number; x: number; y: number; time: number } | undefined
  let previous: { x: number; y: number; time: number } | undefined
  let count = 0
  const pointers = new Set<number>()
  function reset() {
    current = previous = undefined
    count = 0
  }
  function down(event: PointerEvent) {
    if (event.pointerType !== 'touch') return
    pointers.add(event.pointerId)
    if (
      !enabled() ||
      !event.isPrimary ||
      pointers.size !== 1 ||
      (event.target instanceof Element && event.target.closest(controls))
    ) {
      reset()
      return
    }
    current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
    }
  }
  function move(event: PointerEvent) {
    if (
      current?.id === event.pointerId &&
      Math.hypot(event.clientX - current.x, event.clientY - current.y) >
        maxMovement
    )
      reset()
  }
  function up(event: PointerEvent) {
    pointers.delete(event.pointerId)
    if (!current || current.id !== event.pointerId) return
    const tap = current
    current = undefined
    if (
      !enabled() ||
      event.timeStamp - tap.time > maxHold ||
      Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > maxMovement
    ) {
      reset()
      return
    }
    if (
      !previous ||
      tap.time - previous.time > maxGap ||
      Math.hypot(tap.x - previous.x, tap.y - previous.y) > maxDistance
    )
      count = 0
    previous = { x: tap.x, y: tap.y, time: event.timeStamp }
    count++
    if (count === 3) {
      reset()
      activate()
    }
  }
  function cancel(event: PointerEvent) {
    pointers.delete(event.pointerId)
    reset()
  }
  function clear() {
    pointers.clear()
    reset()
  }
  return { down, move, up, cancel, clear }
}
