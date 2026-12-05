<script setup lang="ts">
import { PerspectiveCamera } from 'three'
import { playChime } from '~/game/chime'
import { createTableAudio } from '~/game/audio'
import { createMatch, gateMaxHp, multiballDuration, stepSeconds, type Side } from '~/game/match'
import { meterCapacity } from '~/game/scrap'

import { pressureFormation, type Variant } from '~/game/pressure-prototype'

const props = defineProps<{ variant: Variant }>()
const emit = defineEmits<{ result: [summary: string] }>()
const ticks = ref(0)
const peak = ref(0)
const pressureAt = ref<number>()
function markPressure() {
  if (game.value.phase === 'live' && pressureAt.value === undefined)
    pressureAt.value = Math.floor(ticks.value * stepSeconds)
}

useSeoMeta({ title: 'Bumper Bastion' })
const sides = [-1, 1] as const
const audio = createTableAudio()
const game = shallowRef(createMatch({
  swarmers: pressureFormation(props.variant),
  onBounce: frequency => audio.withContext(context => playChime(context, frequency)),
}))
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
  if (event.code === 'KeyP' && event.type === 'keydown') markPressure()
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
      game.value.advance()
      if (playing) {
        ticks.value++
        peak.value = Math.max(peak.value, game.value.wave.active.length)
        if (game.value.phase === 'clear' || game.value.phase === 'lost') {
          const pressure = pressureAt.value === undefined ? 'unmarked' : pressureAt.value + 's'
          emit('result', game.value.status + ' · Gate ' + game.value.gateHp + '/' + gateMaxHp
            + ' · peak ' + peak.value + ' · first pressure ' + pressure)
        }
      }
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
        <div aria-label="Multiball meter"><dt>Multiball meter</dt><dd>{{ game.meter }} / {{ meterCapacity }}</dd></div>
        <div><dt>On table / peak</dt><dd>{{ game.wave.active.length }} / {{ peak }}</dd></div>
        <div><dt>First pressure</dt><dd>{{ pressureAt === undefined ? '—' : pressureAt + 's' }}</dd></div>
        <button type="button" :disabled="game.phase !== 'live' || pressureAt !== undefined" @click="markPressure">Mark pressure (P)</button>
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
