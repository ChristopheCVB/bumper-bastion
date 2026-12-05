export function playChime(context: AudioContext, frequency: number, delay = 0) {
  const now = context.currentTime + delay
  const tone = context.createOscillator()
  tone.type = 'triangle'
  tone.frequency.value = frequency
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.1, now + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17)
  tone.connect(gain).connect(context.destination)
  tone.start(now)
  tone.stop(now + 0.18)
}
