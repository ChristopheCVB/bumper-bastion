<script setup lang="ts">
import { PerspectiveCamera } from 'three'
import { playChime } from '~/game/chime'
import { createTableAudio } from '~/game/audio'
import { createMatch, gateMaxHp, multiballDuration, stepSeconds, type Side } from '~/game/match'
import { bossMaxHp } from '~/game/siege-boss-prototype'
import type { Curve } from '~/game/full-run-prototype'

const props = defineProps<{ curve: Curve, pickWest: (wave: number, group: number) => boolean }>()
const emit = defineEmits<{ report: [summary: string] }>()
const events = ref<string[]>([])
let ticks = 0
let entryHp = gateMaxHp
function logMoment(action: string) {
  events.value.push('Wave ' + game.value.waveNumber + ' · ' + (ticks * stepSeconds).toFixed(1) + 's · ' + action)
}
watch(events, () => emit('report', events.value.join('\n')), { deep: true })

useSeoMeta({ title: 'Bumper Bastion' })
const sides = [-1, 1] as const
const audio = createTableAudio()
const game = shallowRef(createMatch({
  curve: props.curve, pickWest: props.pickWest, capacity: 16, thresholds: [9, 18, 36],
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
  const previous = game.value.waveNumber
  game.value.flip(side, sources.size > 0)
  if (previous !== game.value.waveNumber) {
    ticks = 0
    entryHp = game.value.gateHp
  }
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
      if (playing && ['intermission', 'lost', 'clear'].includes(game.value.phase)) {
        const outcome = game.value.phase === 'lost' ? 'Breach' : game.value.phase === 'clear' ? 'Victory' : 'Cleared'
        logMoment(outcome + ' · Gate ' + entryHp + ' → ' + game.value.gateHp + ' HP · Multiballs ' + game.value.waveMultiballs)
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
      <header class="table-title"><h1>Bumper Bastion</h1><p class="boss-brief">Wave {{ game.waveNumber }} / 6<span v-if="game.boss"> · Siege Boss</span></p>
        <div v-if="game.phase === 'live'" class="markers">
          <button type="button" @click="logMoment('Lull')">Mark lull</button>
          <button type="button" @click="logMoment('Spike')">Mark spike</button>
        </div></header>
      <dl class="wave-readout">
        <div aria-label="Bastion Gate HP"><dt>Gate HP</dt><dd>{{ game.gateHp }} / {{ gateMaxHp }}</dd></div>
        <div v-if="!game.boss" aria-label="Wave progress"><dt>Wave progress</dt><dd>{{ game.wave.resolved }} / {{ game.wave.total }}</dd></div>
        <div aria-label="Multiball meter"><dt>Multiball meter</dt><dd>{{ game.meter }} / {{ game.capacity }}</dd></div>
        <div v-if="game.boss"><dt>Siege Boss HP</dt><dd>{{ game.boss.hp }} / {{ bossMaxHp }}</dd>
          <meter aria-label="Boss health" :value="game.boss.hp" :max="bossMaxHp" />
        </div>
        <div v-if="game.boss && game.boss.hp > 0"><dt>Approach to Gate</dt><dd>{{ Math.floor(game.boss.approach * 100) }}%</dd></div>
        <div v-if="game.boss"><dt>Escorts on table</dt><dd>{{ game.wave.active.length }}</dd></div>
        <div v-if="!game.boss && game.bumpers.some(b => b.jammed)"><dt>Jammed Cannon</dt><dd class="cue">{{ game.bumpers.filter(b => b.jammed).map(b => b.name).join(' · ') }}</dd></div>
        <div v-if="!game.boss && game.wave.active.some(e => e.target)"><dt>Web incoming</dt><dd class="cue">{{ game.wave.active.filter(e => e.target).map(e => e.target).join(' · ') }}</dd></div>
        <div v-if="game.wave.active.some(e => e.armored)"><dt>Shieldbearer</dt><dd class="cue">Bank behind the blue plate.</dd></div>
      </dl>
      <output v-if="game.phase === 'intermission'" class="wave-prompt">{{ game.status }}</output>
      <div v-else class="table-readout">
        <output v-if="game.phase === 'relaunch'">Relaunch · {{ game.relaunchSide === -1 ? 'Left' : 'Right' }} · {{ Math.ceil(game.relaunchSeconds) }}s</output>
        <output v-else-if="game.phase === 'live' && game.boss?.hp === 0">Boss defeated · Clear the remaining escorts</output>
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
