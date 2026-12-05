export function createTableAudio() {
  let context: AudioContext | undefined

  function unlock() {
    if (typeof AudioContext === 'undefined') return
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume().catch(() => {})
  }

  function withContext(play: (context: AudioContext) => void) {
    if (context?.state === 'running') play(context)
  }

  function relaunch() {
    withContext((context) => {
      const now = context.currentTime
      const duration = 0.21
      const air = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate)
      const samples = air.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const source = context.createBufferSource()
      source.buffer = air
      const filter = context.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(2400, now)
      filter.frequency.exponentialRampToValueAtTime(360, now + duration)
      const gain = context.createGain()
      gain.gain.setValueAtTime(0.001, now)
      gain.gain.exponentialRampToValueAtTime(0.46, now + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.004, now + duration)
      source.connect(filter).connect(gain).connect(context.destination)
      source.start(now)
    })
  }

  function dispose() {
    if (context) void context.close()
    context = undefined
  }

  return { unlock, relaunch, withContext, dispose }
}
