<script setup lang="ts">
import { PerspectiveCamera } from 'three'
import { playChime } from '~/game/chime'
import { createTableAudio } from '~/game/audio'
import { createMatch, gateMaxHp, multiballDuration, stepSeconds, type Side } from '~/game/match'
import { mixedTrios, type Opening } from '~/game/formations-prototype'

const props = defineProps<{ opening: Opening }>()
const emit = defineEmits<{ report: [summary: string] }>()
const events = ref<string[]>([])
let ticks = 0
function logMoment(action: string) {
  events.value.push(action + ' ' + (ticks * stepSeconds).toFixed(1) + 's')
}
watch(events, () => emit('report', events.value.join(' · ')), { deep: true })

useSeoMeta({ title: 'Bumper Bastion' })
const sides = [-1, 1] as const
const audio = createTableAudio()
const game = shallowRef(createMatch({
  swarmers: mixedTrios(props.opening), capacity: 16, thresholds: [9, 18, 36], armedSides: true,
  onEncounter: logMoment,
  onUpgrade: bumper => logMoment(bumper.name + ' T' + bumper.tier),
  onBounce: frequency => audio.withContext(context => playChime(context, frequency)),
}))
function jamCue() {
  const jammed = game.value.bumpers.filter(b => b.jammed)
  if (jammed.length) return 'Hit ' + jammed.map(b => b.name).join(' or ') + ' to clear the web.'
  const incoming = game.value.wave.active.find(e => e.target)
  if (incoming) return 'Web incoming at ' + incoming.target + '.'
  return 'West and East Cannons online.'
}
const frame = ref(0)
const camera = new PerspectiveCamera(38, 16 / 9, 0.1, 100)
camera.position.set(0, 22, 14.5)
camera.lookAt(0, 0, 1.65)

const inputs = { [-1]: new Set<string>(), [1]: new Set<string>() }
function setFlipper(side: Side, source: string, down: boolean) {
  const sources = inputs[side]!
  if (down) {
    audio.unlock()
    sources.add(source)
  } else {
    sources.delete(source)
  }
  game.value.flip(side, sources.size > 0)
  frame.value++
  triggerRef(game)
}
function changeKey(event: KeyboardEvent) {
  const side = event.code === 'KeyA' ? -1 : event.code === 'KeyD' ? 1 : undefined
  if (!side) return
  const down = event.type === 'keydown'
  if (down && (event.altKey || event.ctrlKey || event.metaKey || event.repeat)) return
  if (!down && !inputs[side]!.has(event.code)) return
  event.preventDefault()
  setFlipper(side, event.code, down)
}
function resetKeys() {
  for (const side of sides) {
    inputs[side]!.clear()
    game.value.flip(side, false)
  }
  frame.value++
  triggerRef(game)
}
function pressPointer(event: PointerEvent, side: Side) {
  const button = event.currentTarget as HTMLElement
  button.setPointerCapture(event.pointerId)
  setFlipper(side, String(event.pointerId), true)
}

let animation = 0
onMounted(() => {
  let previous = performance.now()
  let accumulator = 0
  function tick(now: number) {
    accumulator += Math.min((now - previous) / 1000, 0.1)
    previous = now
    while (accumulator >= stepSeconds) {
      const wasArmed = game.value.armed
      const wasRelaunching = game.value.phase === 'relaunch'
      const playing = game.value.phase === 'live' || wasRelaunching
      if (playing) ticks++
      game.value.advance()
      if (playing && (game.value.phase === 'lost' || game.value.phase === 'clear')) logMoment(game.value.status)
      if (!wasArmed && game.value.armed) {
        audio.withContext((context) => {
          playChime(context, 660)
          playChime(context, 990, 0.12)
        })
      }
      if (wasRelaunching && game.value.phase === 'live') audio.relaunch()
      accumulator -= stepSeconds
    }
    const elapsed = multiballDuration - game.value.multiballSeconds
    camera.position.x = Math.sin(elapsed * 85) * Math.max(0, 1 - elapsed / 0.3) * 0.1
    frame.value++
    triggerRef(game)
    animation = requestAnimationFrame(tick)
  }
  animation = requestAnimationFrame(tick)
  window.addEventListener('keydown', changeKey)
  window.addEventListener('keyup', changeKey)
  window.addEventListener('blur', resetKeys)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(animation)
  audio.dispose()
  window.removeEventListener('keydown', changeKey)
  window.removeEventListener('keyup', changeKey)
  window.removeEventListener('blur', resetKeys)
})
</script>

<template>
  <main>
    <section class="table-frame" aria-label="Aligned pinball table">
      <TresCanvas :camera="camera" clear-color="#111b19" :dpr="[1, 1.5]">
        <BastionPlayfield :game="game" :frame="frame" />
      </TresCanvas>
      <header class="table-title"><h1>Bumper Bastion</h1></header>
      <dl class="wave-readout">
        <div aria-label="Bastion Gate HP"><dt>Gate HP</dt><dd>{{ game.gateHp }} / {{ gateMaxHp }}</dd></div>
        <div aria-label="Wave progress"><dt>Wave progress</dt><dd>{{ game.wave.resolved }} / {{ game.wave.total }}</dd></div>
        <div aria-label="Multiball meter"><dt>Multiball meter</dt><dd>{{ game.meter }} / {{ game.capacity }}</dd></div>
        <div><dt>Web-Sapper</dt><dd class="cue">{{ jamCue() }}</dd></div>
        <div><dt>Shieldbearer</dt><dd class="cue">{{ game.wave.active.some(e => e.armored) ? 'Blue plate faces the Gate. Bank behind it.' : 'Watch for a blue shield.' }}</dd></div>
        <div v-if="events.length"><dt>Last contact</dt><dd class="cue">{{ events.at(-1) }}</dd></div>
      </dl>
      <div class="table-readout">
        <output v-if="game.phase === 'relaunch'">Relaunch · {{ game.relaunchSide === -1 ? 'Left' : 'Right' }} · {{ Math.ceil(game.relaunchSeconds) }}s</output>
        <output v-else-if="game.phase === 'live' && game.armed">Multiball ready · Hit any Bumper</output>
        <output v-else-if="game.phase === 'live' && game.multiballSeconds > 0">
          Multiball · {{ Math.ceil(game.multiballSeconds) }}s · {{ game.balls.length }} {{ game.balls.length === 1 ? 'ball' : 'balls' }}
        </output>
        <output v-else-if="game.phase === 'live' && game.balls.length > 1">Timer ended · {{ game.balls.length }} balls in play</output>
        <output v-else>{{ game.status }}</output>
        <p v-if="game.phase === 'relaunch'">Press either flipper to choose the launch side.</p>
        <p v-else-if="game.phase !== 'clear' && game.phase !== 'lost'">Tap as the ball arrives. Hold early to aim, then release to shoot.</p>
      </div>
      <div class="controls">
        <button
          v-for="(side, index) in sides" :key="side" type="button" :aria-pressed="game.flippers[index]?.down"
          :aria-label="side === -1 ? 'Left flipper' : 'Right flipper'"
          @pointerdown.prevent="pressPointer($event, side)" @lostpointercapture="setFlipper(side, String($event.pointerId), false)"
          @keydown.space.enter.prevent="setFlipper(side, $event.code, true)"
          @keyup.space.enter.prevent="setFlipper(side, $event.code, false)"
          @blur="setFlipper(side, 'Space', false); setFlipper(side, 'Enter', false)"
        >
          <kbd>{{ side === -1 ? 'A' : 'D' }}</kbd> {{ side === -1 ? 'Left flipper' : 'Right flipper' }}
        </button>
      </div>
    </section>
  </main>
</template>
