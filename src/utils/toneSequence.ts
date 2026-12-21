export type ToneStep = { frequency: number; index: number; gapBefore: boolean }

/** One oscillator, at most 60 envelopes, one position timer. Audio time is authoritative. */
export function scheduleTones(
  context: AudioContext,
  notes: readonly ToneStep[],
  onPosition: (index: number) => void,
  onComplete: () => void,
): () => void {
  if (
    !notes.length ||
    notes.length > 60 ||
    notes.some(
      (n) =>
        !Number.isFinite(n.frequency) || n.frequency < 220 || n.frequency > 880,
    )
  )
    throw new Error('Invalid tone sequence')
  const tone = context.createOscillator(),
    gain = context.createGain()
  let timer: ReturnType<typeof setInterval> | undefined
  let stopped = false,
    position = -1
  const start = context.currentTime + 0.03
  const end = start + notes.length * 0.2
  const cleanup = () => {
    if (stopped) return
    stopped = true
    clearInterval(timer)
    try {
      tone.stop()
    } catch {
      /* Already stopped or not started. */
    }
    tone.disconnect()
    gain.disconnect()
  }
  try {
    tone.type = 'sine'
    tone.connect(gain).connect(context.destination)
    gain.gain.setValueAtTime(0, context.currentTime)
    notes.forEach((note, i) => {
      const slot = start + i * 0.2
      const sound = slot + (note.gapBefore ? 0.1 : 0.01)
      tone.frequency.setValueAtTime(note.frequency, slot)
      gain.gain.setValueAtTime(0, slot)
      gain.gain.setValueAtTime(0, sound)
      gain.gain.linearRampToValueAtTime(0.035, sound + 0.01)
      gain.gain.setValueAtTime(0.035, slot + 0.16)
      gain.gain.linearRampToValueAtTime(0, slot + 0.19)
    })
    const update = () => {
      if (stopped) return
      const elapsed = context.currentTime - start
      if (elapsed < 0) return
      const index = Math.min(notes.length - 1, Math.floor(elapsed / 0.2))
      if (index !== position) {
        position = index
        onPosition(notes[index]!.index)
      }
      if (context.currentTime >= end) {
        cleanup()
        onComplete()
      }
    }
    tone.start(start)
    tone.stop(end)
    timer = setInterval(update, 25)
    return cleanup
  } catch (error) {
    cleanup()
    throw error
  }
}
